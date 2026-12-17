import { describe, it, expect, beforeEach } from "vitest";
import db from "../app/db.server";
import { handleShopRedact } from "../app/compliance.server";
import {
  deleteOffer,
  saveOffer,
} from "../app/offers/server/offers.server";
import { ensureShopRecord, isModuleEnabled } from "../app/modules.server";
import { parseSelector, selectorSchema } from "../app/offers/model/selector";

const testShop = "offers-o1.myshopify.com";

const conditions = {
  mode: "conditions" as const,
  match: "all" as const,
  rules: [{ field: "tag" as const, op: "is" as const, value: "puppy" }],
  exceptRules: [],
};

async function createOffer(shopId: string) {
  return db.offer.create({
    data: {
      shopId,
      name: "Puppy food to treats",
      priority: 0,
      trigger: conditions,
      recommend: {
        mode: "products",
        productIds: ["1001"],
      },
      placements: ["product_page"],
      members: {
        create: [
          { side: "trigger", productId: "1001" },
          { side: "recommend", productId: "2002", handle: "puppy-treats" },
        ],
      },
      stats: {
        create: [
          {
            day: new Date("2026-12-12T00:00:00.000Z"),
            impressions: 3,
            addToCarts: 1,
          },
        ],
      },
    },
  });
}

describe("O1 offer data", () => {
  beforeEach(async () => {
    await db.shop.deleteMany({ where: { domain: testShop } });
  });

  it("creates the offers module enabled on install", async () => {
    const shop = await ensureShopRecord(testShop);
    const config = await db.moduleConfig.findUnique({
      where: { shopId_module: { shopId: shop.id, module: "offers" } },
    });

    expect(config?.enabled).toBe(true);
    expect(await isModuleEnabled(testShop, "offers")).toBe(true);
  });

  it("creates an offer with the status selected in the editor", async () => {
    const shop = await ensureShopRecord(testShop);
    const offer = await saveOffer(shop.id, null, {
      name: "Puppy food to treats",
      title: "You might also need",
      status: "active",
      trigger: conditions,
      recommend: { mode: "products", productIds: ["2002"] },
      orderMode: "manual",
      order: ["2002"],
      excludedIds: [],
      limit: 4,
      skipInCart: false,
      placements: ["product_page"],
    });

    expect(offer?.status).toBe("active");
  });

  it("does not re-enable offers when an active shop opens the app", async () => {
    const shop = await ensureShopRecord(testShop);
    await db.moduleConfig.update({
      where: { shopId_module: { shopId: shop.id, module: "offers" } },
      data: { enabled: false },
    });

    await ensureShopRecord(testShop);

    expect(await isModuleEnabled(testShop, "offers")).toBe(false);
  });

  it("enables offers again when the shop reinstalls", async () => {
    const shop = await ensureShopRecord(testShop);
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

    await ensureShopRecord(testShop);

    expect(await isModuleEnabled(testShop, "offers")).toBe(true);
  });

  it("cascades offer rows when the shop is deleted", async () => {
    const shop = await ensureShopRecord(testShop);
    const offer = await createOffer(shop.id);

    await db.shop.delete({ where: { id: shop.id } });

    expect(await db.offer.count({ where: { id: offer.id } })).toBe(0);
    expect(await db.offerMember.count({ where: { offerId: offer.id } })).toBe(
      0,
    );
    expect(
      await db.offerStatDaily.count({ where: { offerId: offer.id } }),
    ).toBe(0);
  });

  it("deletes one offer and its members only for the owning shop", async () => {
    const shop = await ensureShopRecord(testShop);
    const other = await ensureShopRecord("offers-o1-other.myshopify.com");
    const offer = await createOffer(shop.id);
    const foreign = await createOffer(other.id);

    expect(await deleteOffer(other.id, offer.id)).toBe(false);
    expect(await db.offer.count({ where: { id: offer.id } })).toBe(1);
    expect(await deleteOffer(shop.id, offer.id)).toBe(true);
    expect(await db.offer.count({ where: { id: offer.id } })).toBe(0);
    expect(await db.offerMember.count({ where: { offerId: offer.id } })).toBe(
      0,
    );
    expect(
      await db.offerStatDaily.count({ where: { offerId: offer.id } }),
    ).toBe(0);
    expect(await db.offer.count({ where: { id: foreign.id } })).toBe(1);

    await db.shop.delete({ where: { id: other.id } });
  });

  it("clears offer data when shop/redact runs", async () => {
    const shop = await ensureShopRecord(testShop);
    const offer = await createOffer(shop.id);

    expect(await handleShopRedact(testShop)).toBe("redacted");
    expect(await db.offer.count({ where: { id: offer.id } })).toBe(0);
    expect(await db.offerMember.count({ where: { offerId: offer.id } })).toBe(
      0,
    );
    expect(
      await db.offerStatDaily.count({ where: { offerId: offer.id } }),
    ).toBe(0);
    expect(await db.shop.count({ where: { id: shop.id } })).toBe(0);
  });

  it("stores no customer-identifying columns on offer tables", async () => {
    const columns = await db.$queryRaw<
      { table_name: string; column_name: string }[]
    >`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name IN ('offers', 'offer_members', 'offer_stats_daily')
      ORDER BY table_name, column_name
    `;

    const names = columns.map((column) => column.column_name);
    expect(names.length).toBeGreaterThan(0);
    expect(
      names.filter((name) =>
        /customer|email|phone|address|ip_address|first_name|last_name/.test(
          name,
        ),
      ),
    ).toEqual([]);
    expect(names).toContain("shop_id");
  });
});

describe("O1 selector schema", () => {
  it("accepts the three selector modes", () => {
    expect(
      parseSelector({ mode: "products", productIds: ["11", "22"] }),
    ).toEqual({ mode: "products", productIds: ["11", "22"] });
    expect(parseSelector({ mode: "collection", collectionId: "33" })).toEqual({
      mode: "collection",
      collectionIds: ["33"],
    });
    expect(
      parseSelector({ mode: "collection", collectionIds: ["33", "44"] }),
    ).toEqual({
      mode: "collection",
      collectionIds: ["33", "44"],
    });
    expect(parseSelector(conditions)).toEqual({
      mode: "conditions",
      match: "all",
      groups: [{ field: "tag", values: ["puppy"] }],
      exceptMode: "products",
      exceptProductIds: [],
      exceptCollectionIds: [],
    });
  });

  it("normalizes legacy rules into multi-value field groups", () => {
    expect(
      parseSelector({
        ...conditions,
        rules: [
          { field: "tag", op: "is", value: "puppy" },
          { field: "tag", op: "is", value: "kitten" },
          { field: "vendor", op: "is", value: "Bowlful" },
        ],
        exceptRules: [{ field: "collection", op: "is", value: "44" }],
      }),
    ).toEqual({
      mode: "conditions",
      match: "all",
      groups: [
        { field: "tag", values: ["puppy", "kitten"] },
        { field: "vendor", values: ["Bowlful"] },
      ],
      exceptMode: "products",
      exceptProductIds: [],
      exceptCollectionIds: [],
    });
  });

  it("preserves the selected exclusion mode and its selections", () => {
    expect(
      parseSelector({
        mode: "conditions",
        match: "any",
        groups: [{ field: "tag", values: ["puppy"] }],
        exceptMode: "collection",
        exceptProductIds: ["11"],
        exceptCollectionIds: ["22"],
      }),
    ).toEqual({
      mode: "conditions",
      match: "any",
      groups: [{ field: "tag", values: ["puppy"] }],
      exceptMode: "collection",
      exceptProductIds: ["11"],
      exceptCollectionIds: ["22"],
    });
  });

  it("rejects selected condition fields without values", () => {
    expect(
      selectorSchema.safeParse({
        mode: "conditions",
        match: "all",
        groups: [{ field: "tag", values: [] }],
        exceptMode: "products",
        exceptProductIds: [],
        exceptCollectionIds: [],
      }).success,
    ).toBe(false);
  });

  it("rejects invalid selectors", () => {
    expect(selectorSchema.safeParse({ mode: "all" }).success).toBe(false);
    expect(
      selectorSchema.safeParse({
        ...conditions,
        rules: [],
      }).success,
    ).toBe(false);
    expect(
      selectorSchema.safeParse({
        ...conditions,
        rules: [{ field: "title", op: "is", value: "puppy" }],
      }).success,
    ).toBe(false);
    expect(
      selectorSchema.safeParse({
        ...conditions,
        rules: [{ field: "tag", op: "is", value: "" }],
      }).success,
    ).toBe(false);
    expect(
      selectorSchema.safeParse({
        ...conditions,
        rules: Array.from({ length: 11 }, () => ({
          field: "tag",
          op: "is",
          value: "puppy",
        })),
      }).success,
    ).toBe(false);
    expect(
      selectorSchema.safeParse({
        mode: "collection",
        collectionId: "",
      }).success,
    ).toBe(false);
    expect(
      selectorSchema.safeParse({
        mode: "collection",
        collectionIds: [],
      }).success,
    ).toBe(false);
  });
});
