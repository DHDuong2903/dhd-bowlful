import { describe, expect, it } from "vitest";
import {
  selectOfferForCart,
  selectOfferForProduct,
  stableShuffle,
  type SelectableOffer,
} from "../app/offers/engine/offer-selection";

function offer(
  partial: Partial<SelectableOffer> & Pick<SelectableOffer, "id" | "priority">,
): SelectableOffer {
  return {
    status: "active",
    title: "You might also need",
    limit: 4,
    skipInCart: true,
    orderMode: "manual",
    order: [],
    excludedIds: [],
    triggerIds: ["10"],
    recommend: [
      { id: "10", handle: "viewed" },
      { id: "21", handle: "one" },
      { id: "22", handle: "two" },
      { id: "23", handle: "three" },
      { id: "24", handle: "four" },
      { id: "25", handle: "five" },
    ],
    ...partial,
  };
}

describe("offer selection", () => {
  it("picks the first active offer by priority", () => {
    const selected = selectOfferForProduct(
      [
        offer({ id: "later", priority: 2, title: "Later" }),
        offer({ id: "first", priority: 0, title: "First" }),
        offer({ id: "inactive", priority: -1, status: "inactive", title: "Inactive" }),
      ],
      "10",
    );

    expect(selected?.offerId).toBe("first");
    expect(selected?.title).toBe("First");
  });

  it("skips offers disabled on the product page", () => {
    const cartOnly = offer({
      id: "cart",
      priority: 0,
      placements: ["cart_page"],
    });
    const product = offer({
      id: "product",
      priority: 1,
      placements: ["product_page"],
    });
    expect(selectOfferForProduct([cartOnly, product], "10")?.offerId).toBe(
      "product",
    );
    expect(selectOfferForProduct([cartOnly], "10")).toBeNull();
    expect(selectOfferForCart([cartOnly], ["10"])?.offerId).toBe("cart");
  });

  it("returns null when no active offer matches", () => {
    expect(
      selectOfferForProduct(
        [offer({ id: "other", priority: 0, triggerIds: ["99"] })],
        "10",
      ),
    ).toBeNull();
  });

  it("drops the viewed product and excluded products", () => {
    const selected = selectOfferForProduct(
      [offer({ id: "a", priority: 0, excludedIds: ["22"] })],
      "10",
    );

    expect(selected?.candidates.map((item) => item.id)).toEqual([
      "21",
      "23",
      "24",
      "25",
    ]);
  });

  it("orders manual candidates by merchant order and keeps the rest after", () => {
    const selected = selectOfferForProduct(
      [offer({ id: "a", priority: 0, order: ["24", "21"] })],
      "10",
    );

    expect(selected?.candidates.map((item) => item.id)).toEqual([
      "24",
      "21",
      "22",
      "23",
      "25",
    ]);
    expect(selected?.candidates.slice(selected.limit).map((item) => item.id)).toEqual(
      ["25"],
    );
  });

  it("shuffles automatic candidates the same way for the same offer", () => {
    const source = offer({ id: "auto-offer", priority: 0, orderMode: "auto" });
    const first = selectOfferForProduct([source], "10");
    const second = selectOfferForProduct([source], "10");

    expect(first?.candidates).toEqual(second?.candidates);
    expect(first?.candidates.map((item) => item.id).sort()).toEqual([
      "21",
      "22",
      "23",
      "24",
      "25",
    ]);
    expect(stableShuffle([1, 2, 3, 4], "seed")).toEqual(
      stableShuffle([1, 2, 3, 4], "seed"),
    );
  });

  it("returns at most 24 candidates", () => {
    const recommend = Array.from({ length: 30 }, (_, index) => ({
      id: String(100 + index),
      handle: `item-${index}`,
    }));
    const selected = selectOfferForProduct(
      [offer({ id: "a", priority: 0, recommend })],
      "10",
    );
    expect(selected?.candidates).toHaveLength(24);
  });

  it("picks the highest priority cart offer that matches any cart product", () => {
    const selected = selectOfferForCart(
      [
        offer({
          id: "later",
          priority: 2,
          placements: ["product_page", "cart_page"],
          triggerIds: ["11"],
        }),
        offer({
          id: "first",
          priority: 0,
          placements: ["product_page", "cart_page"],
          triggerIds: ["10"],
          title: "Cart first",
        }),
        offer({
          id: "product-only",
          priority: -1,
          placements: ["product_page"],
          triggerIds: ["10"],
        }),
      ],
      ["10", "11"],
    );

    expect(selected?.offerId).toBe("first");
    expect(selected?.title).toBe("Cart first");
  });

  it("drops cart products and excluded products from cart recommendations", () => {
    const selected = selectOfferForCart(
      [
        offer({
          id: "a",
          priority: 0,
          placements: ["product_page", "cart_page"],
          excludedIds: ["22"],
        }),
      ],
      ["10", "21"],
    );

    expect(selected?.candidates.map((item) => item.id)).toEqual([
      "23",
      "24",
      "25",
    ]);
  });

  it("returns null for an empty cart or when no cart offer matches", () => {
    expect(selectOfferForCart([offer({ id: "a", priority: 0 })], [])).toBeNull();
    expect(
      selectOfferForCart(
        [offer({ id: "a", priority: 0, placements: ["product_page"] })],
        ["10"],
      ),
    ).toBeNull();
  });

  it("selects cart drawer offers independently of cart page", () => {
    const cartPageOnly = offer({
      id: "page",
      priority: 0,
      placements: ["product_page", "cart_page"],
    });
    const drawerOffer = offer({
      id: "drawer",
      priority: 1,
      placements: ["product_page", "cart_drawer"],
      title: "Drawer",
    });

    expect(selectOfferForCart([cartPageOnly, drawerOffer], ["10"])?.offerId).toBe(
      "page",
    );
    expect(
      selectOfferForCart([cartPageOnly, drawerOffer], ["10"], "cart_drawer")
        ?.offerId,
    ).toBe("drawer");
    expect(
      selectOfferForCart([cartPageOnly], ["10"], "cart_drawer"),
    ).toBeNull();
  });
});
