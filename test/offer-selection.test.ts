import { describe, expect, it } from "vitest";
import {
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
});
