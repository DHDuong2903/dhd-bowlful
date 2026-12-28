import { describe, expect, it } from "vitest";
import { cartLinesDiscountsGenerateRun } from "../src/cart_lines_discounts_generate_run.js";
import { cartDeliveryOptionsDiscountsGenerateRun } from "../src/cart_delivery_options_discounts_generate_run.js";

describe("bowlful discount function", () => {
  it("skips a line without the upsell property", () => {
    const result = cartLinesDiscountsGenerateRun(/** @type {any} */ ({
      presentmentCurrencyRate: "1.0",
      cart: {
        lines: [
          {
            id: "gid://shopify/CartLine/1",
            bowlfulOffer: null,
            merchandise: {
              __typename: "ProductVariant",
              product: { id: "gid://shopify/Product/21" },
            },
          },
        ],
      },
      discount: {
        discountClasses: ["PRODUCT"],
        bowlful1: {
          jsonValue: {
            offers: [
              { id: "offer-1", type: "amount", value: "5", ids: ["21"] },
            ],
          },
        },
      },
    }));
    expect(result.operations).toEqual([]);
  });

  it("does not discount shipping", () => {
    expect(cartDeliveryOptionsDiscountsGenerateRun()).toEqual({
      operations: [],
    });
  });
});
