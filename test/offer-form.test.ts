import { describe, expect, it, beforeEach } from "vitest";
import db from "../app/db.server";
import { ensureShopRecord } from "../app/modules.server";
import {
  APP_ERROR,
  PRODUCT_ERROR,
  moveItem,
  offerErrorMessage,
  parsePlacements,
  togglePlacement,
  prioritiesFromOrder,
  validateOfferInput,
  type OfferInput,
} from "../app/offers/model/offer-form";
import {
  listOffers,
  saveOfferPriorities,
} from "../app/offers/server/offers.server";

const conditions = {
  mode: "conditions" as const,
  match: "all" as const,
  groups: [{ field: "tag" as const, values: ["puppy"] }],
  exceptMode: "products" as const,
  exceptProductIds: [],
  exceptCollectionIds: [],
};

function validInput(overrides: Partial<OfferInput> = {}): OfferInput {
  return {
    name: "Puppy food to treats",
    title: "You might also need",
    status: "inactive",
    trigger: conditions,
    recommend: { mode: "products", productIds: ["1001"] },
    orderMode: "auto",
    order: [],
    excludedIds: [],
    limit: 4,
    skipInCart: true,
    placements: ["product_page"],
    ...overrides,
  };
}

describe("offer form validation", () => {
  it("accepts a complete offer", () => {
    expect(validateOfferInput(validInput())).toEqual({});
  });

  it("rejects a percent or amount outside the allowed range", () => {
    expect(
      validateOfferInput(
        validInput({ discountType: "percent", discountValue: "0" }),
      ).discountValue,
    ).toBe("Enter a percentage from 1 to 100.");
    expect(
      validateOfferInput(
        validInput({ discountType: "amount", discountValue: "0" }),
      ).discountValue,
    ).toBe("Enter an amount greater than 0.");
    expect(
      validateOfferInput(
        validInput({ discountType: "percent", discountValue: "15" }),
      ),
    ).toEqual({});
  });

  it("keeps only the placements selected by the merchant", () => {
    expect(parsePlacements(["cart_page", "other"])).toEqual(["cart_page"]);
    expect(parsePlacements(["cart_drawer", "cart_page"])).toEqual([
      "cart_page",
      "cart_drawer",
    ]);
    expect(parsePlacements([])).toEqual([]);
    expect(parsePlacements(null)).toEqual(["product_page"]);
    expect(togglePlacement(["product_page"], "product_page", false)).toEqual(
      [],
    );
    expect(togglePlacement(["cart_drawer"], "product_page", true)).toEqual([
      "product_page",
      "cart_drawer",
    ]);
  });

  it("toggles cart page and cart drawer independently", () => {
    expect(togglePlacement(["product_page"], "cart_drawer", true)).toEqual([
      "product_page",
      "cart_drawer",
    ]);
    expect(
      togglePlacement(["product_page", "cart_page"], "cart_drawer", true),
    ).toEqual(["product_page", "cart_page", "cart_drawer"]);
    expect(
      togglePlacement(
        ["product_page", "cart_page", "cart_drawer"],
        "cart_page",
        false,
      ),
    ).toEqual(["product_page", "cart_drawer"]);
  });

  it("requires a name and a title", () => {
    const errors = validateOfferInput(validInput({ name: "  ", title: "" }));
    expect(errors.name).toBe("This field is required.");
    expect(errors.title).toBe("This field is required.");
  });

  it("requires button text and limits it to 24 characters", () => {
    expect(validateOfferInput(validInput({ buttonText: "  " })).buttonText).toBe(
      "This field is required.",
    );
    expect(
      validateOfferInput(validInput({ buttonText: "b".repeat(25) })).buttonText,
    ).toBe("Button text must be 24 characters or fewer.");
  });

  it("limits name and title to 60 characters", () => {
    const errors = validateOfferInput(
      validInput({ name: "n".repeat(61), title: "t".repeat(61) }),
    );
    expect(errors.name).toBe("Offer name must be 60 characters or fewer.");
    expect(errors.title).toBe("Title must be 60 characters or fewer.");
  });

  it("requires both product selectors", () => {
    const errors = validateOfferInput(
      validInput({
        trigger: { mode: "products", productIds: [] },
        recommend: { mode: "products", productIds: [] },
      }),
    );
    expect(errors.trigger).toBe("This field is required.");
    expect(errors.recommend).toBe("This field is required.");
  });

  it("reports missing match values without requiring exclusions", () => {
    const errors = validateOfferInput(
      validInput({
        trigger: {
          mode: "conditions",
          match: "all",
          groups: [{ field: "tag", values: ["  "] }],
          exceptMode: "products",
          exceptProductIds: [],
          exceptCollectionIds: [],
        },
      }),
    );

    expect(errors["trigger.groups.tag"]).toBe("This field is required.");
    expect(errors.trigger).toBeUndefined();

    const corrected = validateOfferInput(
      validInput({
        trigger: {
          mode: "conditions",
          match: "all",
          groups: [{ field: "tag", values: ["puppy"] }],
          exceptMode: "products",
          exceptProductIds: [],
          exceptCollectionIds: [],
        },
      }),
    );
    expect(corrected["trigger.groups.tag"]).toBeUndefined();
  });

  it("reports overlong condition values and empty collections", () => {
    const errors = validateOfferInput(
      validInput({
        trigger: {
          mode: "conditions",
          match: "all",
          groups: [{ field: "tag", values: ["x".repeat(101)] }],
          exceptMode: "products",
          exceptProductIds: [],
          exceptCollectionIds: [],
        },
        recommend: { mode: "collection", collectionIds: [] },
      }),
    );

    expect(errors["trigger.groups.tag"]).toBe("Use 100 characters or fewer.");
    expect(errors.recommend).toBe("This field is required.");
  });

  it("requires at least one matching condition", () => {
    const errors = validateOfferInput(
      validInput({
        trigger: {
          mode: "conditions",
          match: "all",
          groups: [],
          exceptMode: "products",
          exceptProductIds: [],
          exceptCollectionIds: [],
        },
      }),
    );
    expect(errors.trigger).toBe("This field is required.");
  });

  it("keeps the item limit between 1 and 8", () => {
    expect(validateOfferInput(validInput({ limit: Number.NaN })).limit).toBe(
      "This field is required.",
    );
    expect(validateOfferInput(validInput({ limit: 0 })).limit).toBe(
      "Show up to must be between 1 and 8.",
    );
    expect(validateOfferInput(validInput({ limit: 9 })).limit).toBe(
      "Show up to must be between 1 and 8.",
    );
    expect(validateOfferInput(validInput({ limit: 4.5 })).limit).toBe(
      "Show up to must be between 1 and 8.",
    );
  });

  it("rejects a manual order longer than 50", () => {
    const errors = validateOfferInput(
      validInput({
        orderMode: "manual",
        order: Array.from({ length: 51 }, (_, index) => String(index)),
      }),
    );
    expect(errors.order).toBe("You can order the first 50 products.");
  });
});

describe("offer error states", () => {
  it("uses the product loading error", () => {
    expect(offerErrorMessage("products")).toBe(
      "We couldn't load your products. Try again.",
    );
    expect(offerErrorMessage("products")).toBe(PRODUCT_ERROR);
  });

  it("uses the app error and says the store is unaffected", () => {
    expect(offerErrorMessage("app")).toBe(APP_ERROR);
    expect(offerErrorMessage("unknown")).toContain("Your store isn't affected");
  });
});

describe("drag priority persistence", () => {
  const domain = "offers-o3.myshopify.com";

  beforeEach(async () => {
    await db.shop.deleteMany({ where: { domain } });
  });

  it("stores priority from the dragged order", async () => {
    const shop = await ensureShopRecord(domain);
    const created = [];
    for (const [index, name] of ["First", "Second", "Third"].entries()) {
      created.push(
        await db.offer.create({
          data: {
            shopId: shop.id,
            name,
            priority: index,
            trigger: conditions,
            recommend: conditions,
            placements: ["product_page"],
          },
        }),
      );
    }

    const dragged = moveItem(created, 2, 0);
    expect(dragged.map((offer) => offer.name)).toEqual([
      "Third",
      "First",
      "Second",
    ]);
    expect(prioritiesFromOrder(dragged.map((offer) => offer.id))).toEqual([
      { id: dragged[0]!.id, priority: 0 },
      { id: dragged[1]!.id, priority: 1 },
      { id: dragged[2]!.id, priority: 2 },
    ]);

    await saveOfferPriorities(
      shop.id,
      dragged.map((offer) => offer.id),
    );

    const listed = await listOffers(shop.id);
    expect(listed.map((offer) => offer.name)).toEqual([
      "Third",
      "First",
      "Second",
    ]);
    expect(listed.map((offer) => offer.priority)).toEqual([0, 1, 2]);

    await db.shop.deleteMany({ where: { domain } });
  });

  it("does not change offers that belong to another shop", async () => {
    const shop = await ensureShopRecord(domain);
    const other = await ensureShopRecord("offers-o3-other.myshopify.com");
    const mine = await db.offer.create({
      data: {
        shopId: shop.id,
        name: "Mine",
        priority: 0,
        trigger: conditions,
        recommend: conditions,
        placements: ["product_page"],
      },
    });
    const theirs = await db.offer.create({
      data: {
        shopId: other.id,
        name: "Theirs",
        priority: 4,
        trigger: conditions,
        recommend: conditions,
        placements: ["product_page"],
      },
    });

    await saveOfferPriorities(shop.id, [theirs.id, mine.id]);
    const unchanged = await db.offer.findUnique({ where: { id: theirs.id } });
    expect(unchanged?.priority).toBe(4);

    await db.shop.deleteMany({
      where: { domain: { in: [domain, "offers-o3-other.myshopify.com"] } },
    });
  });
});
