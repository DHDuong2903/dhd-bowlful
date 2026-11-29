import { describe, it, expect, beforeEach } from "vitest";
import db from "../app/db.server";
import { isModuleEnabled, upsertShopRecord } from "../app/modules.server";

describe("Ticket T2: Shop & ModuleConfig Infrastructure", () => {
  const testShop = "test-pet-store.myshopify.com";

  beforeEach(async () => {
    // Clean test database before each test
    await db.session.deleteMany({ where: { shop: testShop } });
    await db.shop.deleteMany({ where: { domain: testShop } });
  });

  it("should return false for uninstalled or non-existent shop", async () => {
    const enabled = await isModuleEnabled(testShop, "finder");
    expect(enabled).toBe(false);
  });

  it("should enable and disable module configs properly", async () => {
    const shop = await upsertShopRecord(testShop);
    expect(shop.domain).toBe(testShop);
    expect(shop.uninstalledAt).toBeNull();

    // Create module config for finder
    await db.moduleConfig.create({
      data: {
        shopId: shop.id,
        module: "finder",
        enabled: true,
        settings: { quizTitle: "Find Your Dog Food" },
      },
    });

    let enabled = await isModuleEnabled(testShop, "finder");
    expect(enabled).toBe(true);

    // Disable module
    await db.moduleConfig.update({
      where: {
        shopId_module: {
          shopId: shop.id,
          module: "finder",
        },
      },
      data: { enabled: false },
    });

    enabled = await isModuleEnabled(testShop, "finder");
    expect(enabled).toBe(false);
  });

  it("should disable modules when shop uninstalls", async () => {
    const shop = await upsertShopRecord(testShop);
    await db.moduleConfig.create({
      data: {
        shopId: shop.id,
        module: "bundles",
        enabled: true,
      },
    });

    expect(await isModuleEnabled(testShop, "bundles")).toBe(true);

    // Simulate app/uninstalled webhook logic
    await db.$transaction([
      db.shop.update({
        where: { id: shop.id },
        data: { uninstalledAt: new Date() },
      }),
      db.moduleConfig.updateMany({
        where: { shopId: shop.id },
        data: { enabled: false },
      }),
    ]);

    expect(await isModuleEnabled(testShop, "bundles")).toBe(false);
    const updatedShop = await db.shop.findUnique({ where: { id: shop.id } });
    expect(updatedShop?.uninstalledAt).not.toBeNull();
  });

  it("should handle REINSTALL correctly: restores active status and preserves/reactivates configs", async () => {
    // 1. Initial install
    const shop = await upsertShopRecord(testShop);
    await db.moduleConfig.create({
      data: {
        shopId: shop.id,
        module: "finder",
        enabled: true,
        settings: { quizTitle: "Dog Food Quiz" },
      },
    });

    // 2. Merchant uninstalls app
    await db.$transaction([
      db.shop.update({
        where: { id: shop.id },
        data: { uninstalledAt: new Date() },
      }),
      db.moduleConfig.updateMany({
        where: { shopId: shop.id },
        data: { enabled: false },
      }),
    ]);
    expect(await isModuleEnabled(testShop, "finder")).toBe(false);

    // 3. Merchant REINSTALLS the app (upsertShopRecord called on auth/entry)
    const reinstalledShop = await upsertShopRecord(testShop);
    expect(reinstalledShop.uninstalledAt).toBeNull();

    // Re-enable module upon merchant setting or onboarding
    await db.moduleConfig.update({
      where: {
        shopId_module: {
          shopId: shop.id,
          module: "finder",
        },
      },
      data: { enabled: true },
    });

    expect(await isModuleEnabled(testShop, "finder")).toBe(true);
  });

  it("should PROTECT reinstalled shop when shop/redact arrives after reinstall", async () => {
    // 1. Shop uninstalled then reinstalled within 48h
    const shop = await upsertShopRecord(testShop);
    expect(shop.uninstalledAt).toBeNull(); // Active store

    // 2. Simulate shop/redact webhook check
    const existingShop = await db.shop.findUnique({ where: { domain: testShop } });
    if (existingShop && existingShop.uninstalledAt === null) {
      // Must skip deletion!
    } else if (existingShop) {
      await db.$transaction(async (tx) => {
        await tx.session.deleteMany({ where: { shop: testShop } });
        await tx.shop.deleteMany({ where: { domain: testShop } });
      });
    }

    // Verify shop was NOT deleted
    const count = await db.shop.count({ where: { domain: testShop } });
    expect(count).toBe(1);
  });

  it("should completely redact shop and cascaded configs when confirmed uninstalled (Idempotent)", async () => {
    const shop = await upsertShopRecord(testShop);
    await db.shop.update({
      where: { id: shop.id },
      data: { uninstalledAt: new Date() },
    });

    await db.session.create({
      data: {
        id: "test-session-id",
        shop: testShop,
        state: "active",
        accessToken: "test-token",
        isOnline: false,
      },
    });

    await db.moduleConfig.create({
      data: {
        shopId: shop.id,
        module: "finder",
        enabled: false,
      },
    });

    // Run redact 1st time
    await db.$transaction(async (tx) => {
      await tx.session.deleteMany({ where: { shop: testShop } });
      await tx.shop.deleteMany({ where: { domain: testShop } });
    });

    expect(await db.shop.count({ where: { domain: testShop } })).toBe(0);
    expect(await db.moduleConfig.count({ where: { shopId: shop.id } })).toBe(0);

    // Run redact 2nd time (Duplicate / Retry webhook) - Must NOT throw
    await expect(
      db.$transaction(async (tx) => {
        await tx.session.deleteMany({ where: { shop: testShop } });
        await tx.shop.deleteMany({ where: { domain: testShop } });
      }),
    ).resolves.not.toThrow();
  });
});
