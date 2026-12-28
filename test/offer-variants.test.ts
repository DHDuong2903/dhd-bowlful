import { describe, expect, it, vi } from "vitest";
import {
  listProductVariants,
  type ProductVariantCard,
} from "../app/offers/server/offers.server";
import type { AdminGraphql } from "../app/offers/engine/selector-engine";

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

describe("offer product variants", () => {
  it("returns variant ids, labels, and availability for preview cards", async () => {
    const graphql = vi.fn(async (query: string) => {
      expect(query).toContain("variants(first: 250)");
      return jsonResponse({
        data: {
          shop: { currencyCode: "USD" },
          nodes: [
            {
              id: "gid://shopify/Product/101",
              variants: {
                nodes: [
                  {
                    id: "gid://shopify/ProductVariant/201",
                    title: "Small / Blue",
                    availableForSale: true,
                    price: "12.00",
                  },
                  {
                    id: "gid://shopify/ProductVariant/202",
                    title: "Large / Blue",
                    availableForSale: false,
                    price: "14.00",
                  },
                ],
              },
            },
          ],
        },
      });
    });

    const variants = await listProductVariants(
      { graphql } as AdminGraphql,
      ["101"],
    );

    expect(variants).toEqual({
      "101": [
        {
          id: "201",
          title: "Small / Blue",
          available: true,
          priceAmount: 12,
          currencyCode: "USD",
        },
        {
          id: "202",
          title: "Large / Blue",
          available: false,
          priceAmount: 14,
          currencyCode: "USD",
        },
      ],
    });
  });

  it("does not call Shopify when there are no product ids", async () => {
    const graphql = vi.fn();

    const variants: Record<string, ProductVariantCard[]> =
      await listProductVariants({ graphql } as AdminGraphql, []);

    expect(variants).toEqual({});
    expect(graphql).not.toHaveBeenCalled();
  });
});
