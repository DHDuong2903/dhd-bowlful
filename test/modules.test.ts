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

  it("should completely redact shop and cascaded configs when handleShopRedact runs (Idempotent)", async () => {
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

    const { handleShopRedact } = await import("../app/compliance.server");

    // Run redact 1st time
    expect(await handleShopRedact(testShop)).toBe("redacted");
    expect(await db.shop.count({ where: { domain: testShop } })).toBe(0);
    expect(await db.moduleConfig.count({ where: { shopId: shop.id } })).toBe(0);
    expect(await db.session.count({ where: { shop: testShop } })).toBe(0);

    // Run redact 2nd time (Duplicate / Retry webhook) - Must NOT throw
    expect(await handleShopRedact(testShop)).toBe("noop");
  });
});
