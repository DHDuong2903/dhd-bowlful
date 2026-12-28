import { describe, expect, it } from "vitest";
import {
  currencySymbol,
  discountedAmount,
  normalizeDiscountValue,
  packDiscountMetafields,
} from "../app/offers/model/offer-discount";
import { cartLinesDiscountsGenerateRun } from "../extensions/bowlful-discount/src/cart_lines_discounts_generate_run.js";

describe("offer discount", () => {
  it("accepts percent and amount values and rejects the rest", () => {
    expect(normalizeDiscountValue("percent", "10")).toBe("10");
    expect(normalizeDiscountValue("percent", "0")).toBeNull();
    expect(normalizeDiscountValue("percent", "10.5")).toBeNull();
    expect(normalizeDiscountValue("amount", "2.50")).toBe("2.50");
    expect(normalizeDiscountValue("amount", "0")).toBeNull();
    expect(normalizeDiscountValue("none", "10")).toBeNull();
  });

  it("shows the shop currency symbol on the amount field", () => {
    expect(currencySymbol("USD")).toBe("$");
    expect(currencySymbol("EUR")).toBe("€");
    expect(currencySymbol(null)).toBe("");
  });

  it("floors a fixed amount at zero and converts with the presentment rate", () => {
    expect(discountedAmount(20, "percent", "10")).toBe(18);
    expect(discountedAmount(4, "amount", "5")).toBe(0);
    expect(discountedAmount(20, "amount", "5", 2)).toBe(10);
  });

  it("splits recommend ids across metafields under the Function size limit", () => {
    const ids = Array.from({ length: 1200 }, (_, index) => String(100000 + index));
    const packed = packDiscountMetafields([
      { id: "offer-1", type: "percent", value: "15", ids },
    ]);
    expect(packed).toHaveLength(8);
    expect(packed.every((value) => value.length <= 9500)).toBe(true);
    const restored = packed.flatMap((value) =>
      (JSON.parse(value).offers ?? []).flatMap(
        (offer: { ids: string[] }) => offer.ids,
      ),
    );
    expect(restored).toEqual(ids);
  });

  it("discounts only upsell lines whose product is in Recommend", () => {
    const input = {
      presentmentCurrencyRate: "1.0",
      cart: {
        lines: [
          line("1", "offer-1", "gid://shopify/Product/21"),
          line("2", null, "gid://shopify/Product/21"),
          line("3", "offer-1", "gid://shopify/Product/99"),
        ],
      },
      discount: {
        discountClasses: ["PRODUCT"],
        bowlful1: {
          jsonValue: {
            offers: [
              {
                id: "offer-1",
                type: "percent",
                value: "10",
                ids: ["21"],
              },
            ],
          },
        },
      },
    };

    const result = cartLinesDiscountsGenerateRun(
      input as Parameters<typeof cartLinesDiscountsGenerateRun>[0],
    );
    const candidates =
      result.operations[0]?.productDiscountsAdd?.candidates ?? [];
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.targets[0]?.cartLine?.id).toBe(
      "gid://shopify/CartLine/1",
    );
    expect(candidates[0]?.value).toEqual({ percentage: { value: "10" } });
  });
});

function line(id: string, offerId: string | null, productId: string) {
  return {
    id: `gid://shopify/CartLine/${id}`,
    bowlfulOffer: offerId ? { value: offerId } : null,
    merchandise: {
      __typename: "ProductVariant",
      product: { id: productId },
    },
  };
}
