import { describe, expect, it, vi } from "vitest";
import {
  buildGroupedSearchQuery,
  buildCollectionSearchQuery,
  buildSearchQuery,
  escapeSearchValue,
} from "../app/offers/model/search-query";
import {
  enumerateSelector,
  previewSelector,
  subtractExcluded,
  type AdminGraphql,
} from "../app/offers/engine/selector-engine";

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

describe("buildSearchQuery", () => {
  it("joins conditions with AND and keeps only products on sale", () => {
    expect(
      buildSearchQuery(
        [
          { field: "tag", op: "is", value: "puppy" },
          { field: "product_type", op: "is", value: "Food" },
        ],
        "all",
      ),
    ).toBe(
      '(tag:"puppy" AND product_type:"Food") AND status:active AND published_status:published',
    );
  });

  describe("buildGroupedSearchQuery", () => {
    it("matches any selected value within a field before applying match all", () => {
      expect(
        buildGroupedSearchQuery(
          [
            { field: "tag", values: ["puppy", "kitten"] },
            { field: "vendor", values: ["Bowlful"] },
          ],
          "all",
        ),
      ).toBe(
        '((tag:"puppy" OR tag:"kitten") AND vendor:"Bowlful") AND status:active AND published_status:published',
      );
    });

    it("applies match any between fields while preserving title word matching", () => {
      expect(
        buildGroupedSearchQuery(
          [
            { field: "title", values: ["treat", "snack"] },
            { field: "collection", values: ["44"] },
          ],
          "any",
        ),
      ).toBe(
        '((title:"treat" OR title:"snack") OR collection_id:44) AND status:active AND published_status:published',
      );
    });
  });

  it("joins conditions with OR", () => {
    expect(
      buildSearchQuery(
        [
          { field: "vendor", op: "is", value: "Bowlful" },
          { field: "title", op: "has_word", value: "treat" },
        ],
        "any",
      ),
    ).toBe(
      '(vendor:"Bowlful" OR title:"treat") AND status:active AND published_status:published',
    );
  });

  it("maps a collection rule to collection_id", () => {
    expect(
      buildSearchQuery(
        [
          {
            field: "collection",
            op: "is",
            value: "gid://shopify/Collection/44",
          },
        ],
        "all",
      ),
    ).toBe("collection_id:44 AND status:active AND published_status:published");
  });

  it("quotes injected search syntax as one value", () => {
    const query = buildSearchQuery(
      [{ field: "tag", op: "is", value: "puppy OR vendor:x" }],
      "all",
    );
    expect(query).toBe(
      'tag:"puppy OR vendor:x" AND status:active AND published_status:published',
    );
    expect(query).not.toContain("tag:puppy OR vendor:x");
  });

  it("escapes quotes and backslashes and drops control characters", () => {
    expect(escapeSearchValue('pup"py\\food\n')).toBe('pup\\"py\\\\food');
    expect(
      buildSearchQuery(
        [{ field: "tag", op: "is", value: 'pup"py OR vendor:x' }],
        "all",
      ),
    ).toContain('tag:"pup\\"py OR vendor:x"');
  });

  it("limits a value to 100 characters", () => {
    expect(escapeSearchValue("a".repeat(120))).toHaveLength(100);
  });
});

describe("buildCollectionSearchQuery", () => {
  it("matches products from any selected collection and keeps the sale filters", () => {
    expect(
      buildCollectionSearchQuery(["gid://shopify/Collection/44", "55", "44"]),
    ).toBe(
      "(collection_id:44 OR collection_id:55) AND status:active AND published_status:published",
    );
  });

  it("returns null when no valid collection IDs are selected", () => {
    expect(buildCollectionSearchQuery(["invalid"])).toBeNull();
  });
});

describe("subtractExcluded", () => {
  it("removes products that match any exclusion set", () => {
    expect(
      subtractExcluded(
        [
          { id: "1", handle: "a" },
          { id: "2", handle: "b" },
          { id: "3", handle: "c" },
        ],
        [["2"], ["3", "9"]],
      ),
    ).toEqual([{ id: "1", handle: "a" }]);
  });
});

describe("selector queries", () => {
  it("enumerates active published products from multiple collections", async () => {
    const graphql = vi.fn(async () =>
      jsonResponse({
        data: {
          products: {
            nodes: [
              {
                id: "gid://shopify/Product/11",
                handle: "puppy-food",
                title: "Puppy food",
              },
            ],
            pageInfo: { hasNextPage: false, endCursor: null },
          },
        },
      }),
    );

    const products = await enumerateSelector({ graphql } as AdminGraphql, {
      mode: "collection",
      collectionIds: ["44", "55"],
    });

    expect(products).toEqual([{ id: "11", handle: "puppy-food" }]);
    const queryCall = graphql.mock.calls.at(0) as
      [string, { variables?: Record<string, unknown> }] | undefined;
    expect(queryCall?.[1]?.variables).toEqual({
      query:
        "(collection_id:44 OR collection_id:55) AND status:active AND published_status:published",
      first: 250,
      cursor: null,
    });
  });

  it("previews a condition selector with count and the first 10 products", async () => {
    const graphql = vi.fn(async () =>
      jsonResponse({
        data: {
          productsCount: { count: 12 },
          products: {
            nodes: [
              {
                id: "gid://shopify/Product/11",
                handle: "puppy-food",
                title: "Puppy food",
              },
            ],
          },
        },
        extensions: {
          cost: {
            requestedQueryCost: 10,
            throttleStatus: { currentlyAvailable: 1000, restoreRate: 100 },
          },
        },
      }),
    );

    const preview = await previewSelector({ graphql } as AdminGraphql, {
      mode: "conditions",
      match: "all",
      groups: [{ field: "tag", values: ["puppy"] }],
      exceptMode: "products",
      exceptProductIds: [],
      exceptCollectionIds: [],
    });

    expect(preview).toEqual({
      count: 12,
      first10: [{ id: "11", handle: "puppy-food", title: "Puppy food" }],
    });
    const previewCall = graphql.mock.calls.at(0) as
      [string, { variables?: Record<string, unknown> }] | undefined;
    expect(previewCall?.[1]).toEqual({
      variables: {
        query: 'tag:"puppy" AND status:active AND published_status:published',
        limit: 10000,
      },
    });
  });

  it("subtracts specifically excluded products when enumerating", async () => {
    const graphql = vi.fn(async (document: string) => {
      if (document.includes("SelectorProductsById")) {
        return jsonResponse({
          data: {
            nodes: [
              {
                id: "gid://shopify/Product/2",
                handle: "sale-toy",
                title: "Sale toy",
                status: "ACTIVE",
                publishedAt: "2026-01-01T00:00:00Z",
              },
            ],
          },
        });
      }
      return jsonResponse({
        data: {
          products: {
            nodes: [
              { id: "gid://shopify/Product/1", handle: "toy", title: "Toy" },
              {
                id: "gid://shopify/Product/2",
                handle: "sale-toy",
                title: "Sale toy",
              },
            ],
            pageInfo: { hasNextPage: false, endCursor: null },
          },
        },
      });
    });

    const members = await enumerateSelector({ graphql } as AdminGraphql, {
      mode: "conditions",
      match: "all",
      groups: [{ field: "product_type", values: ["Toy"] }],
      exceptMode: "products",
      exceptProductIds: ["2"],
      exceptCollectionIds: [],
    });

    expect(members).toEqual([{ id: "1", handle: "toy" }]);
    expect(graphql).toHaveBeenCalledTimes(2);
  });

  it("subtracts products in selected exclusion collections", async () => {
    const graphql = vi.fn(
      async (
        _document: string,
        options?: { variables?: Record<string, unknown> },
      ) => {
        const query = String(options?.variables?.query ?? "");
        const nodes = query.includes("collection_id:44")
          ? [
              {
                id: "gid://shopify/Product/2",
                handle: "excluded-toy",
                title: "Excluded toy",
              },
            ]
          : [
              { id: "gid://shopify/Product/1", handle: "toy", title: "Toy" },
              {
                id: "gid://shopify/Product/2",
                handle: "excluded-toy",
                title: "Excluded toy",
              },
            ];
        return jsonResponse({
          data: {
            products: {
              nodes,
              pageInfo: { hasNextPage: false, endCursor: null },
            },
          },
        });
      },
    );

    const members = await enumerateSelector({ graphql } as AdminGraphql, {
      mode: "conditions",
      match: "all",
      groups: [{ field: "product_type", values: ["Toy"] }],
      exceptMode: "collection",
      exceptProductIds: [],
      exceptCollectionIds: ["44"],
    });

    expect(members).toEqual([{ id: "1", handle: "toy" }]);
    expect(graphql).toHaveBeenCalledTimes(2);
  });

  it("keeps selected products that are active and published, in the chosen order", async () => {
    const graphql = vi.fn(async () =>
      jsonResponse({
        data: {
          nodes: [
            {
              id: "gid://shopify/Product/22",
              handle: "second",
              title: "Second",
              status: "ACTIVE",
              publishedAt: "2026-01-01T00:00:00Z",
            },
            {
              id: "gid://shopify/Product/11",
              handle: "first",
              title: "First",
              status: "DRAFT",
              publishedAt: "2026-01-01T00:00:00Z",
            },
          ],
        },
      }),
    );

    const members = await enumerateSelector({ graphql } as AdminGraphql, {
      mode: "products",
      productIds: ["22", "11"],
    });

    expect(members).toEqual([{ id: "22", handle: "second" }]);
  });
});
