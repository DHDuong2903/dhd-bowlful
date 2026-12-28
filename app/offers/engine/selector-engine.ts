import type { Selector } from "../model/selector";
import {
  buildCollectionSearchQuery,
  buildGroupedSearchQuery,
  numericResourceId,
} from "../model/search-query";

export type AdminGraphql = {
  graphql: (
    query: string,
    options?: { variables?: Record<string, unknown> },
  ) => Promise<Response>;
};

export type SelectorProduct = {
  id: string;
  handle: string;
  title: string;
};

export type SelectorMember = {
  id: string;
  handle: string;
};

export type SelectorPreview = {
  count: number;
  first10: SelectorProduct[];
};

export type SelectorSuggestions = {
  collections: { id: string; title: string; productCount: number }[];
  productTypes: string[];
  vendors: string[];
  tags: string[];
};

const PAGE_SIZE = 250;
const ENUMERATE_LIMIT = 5000;
const COUNT_LIMIT = 10000;

type QueryCost = {
  requestedQueryCost?: number;
  throttleStatus?: {
    currentlyAvailable?: number;
    restoreRate?: number;
  };
};

type GraphqlPayload<T> = {
  data?: T;
  errors?: { message?: string; extensions?: { code?: string } }[];
  extensions?: { cost?: QueryCost };
};

type ProductNode = {
  id: string;
  handle: string;
  title?: string;
  status?: string;
  publishedAt?: string | null;
};

export function subtractExcluded<T extends { id: string }>(
  matches: T[],
  excludedIds: Iterable<string>[],
): T[] {
  const excluded = new Set<string>();
  for (const ids of excludedIds) {
    for (const id of ids) excluded.add(id);
  }
  return matches.filter((item) => !excluded.has(item.id));
}

function productGid(id: string): string | null {
  const numeric = numericResourceId(id);
  return numeric ? `gid://shopify/Product/${numeric}` : null;
}

function toMember(node: ProductNode): SelectorProduct | null {
  const id = numericResourceId(node.id);
  if (!id) return null;
  return { id, handle: node.handle, title: node.title ?? "" };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createClient(admin: AdminGraphql) {
  let lastCost: QueryCost | undefined;

  async function waitForBudget() {
    const available = lastCost?.throttleStatus?.currentlyAvailable;
    const requested = lastCost?.requestedQueryCost;
    const restoreRate = lastCost?.throttleStatus?.restoreRate;
    if (
      available == null ||
      requested == null ||
      restoreRate == null ||
      restoreRate <= 0 ||
      available >= requested
    ) {
      return;
    }
    const waitMs = Math.ceil(((requested - available) / restoreRate) * 1000);
    await sleep(Math.max(waitMs, 0));
  }

  async function query<T>(
    document: string,
    variables?: Record<string, unknown>,
  ): Promise<T> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await waitForBudget();
      const response = await admin.graphql(document, { variables });
      const payload = (await response.json()) as GraphqlPayload<T>;
      lastCost = payload.extensions?.cost;
      const throttled = payload.errors?.some(
        (error) => error.extensions?.code === "THROTTLED",
      );
      if (throttled) {
        const restoreRate = lastCost?.throttleStatus?.restoreRate ?? 1;
        await sleep(Math.max(1000, Math.ceil(1000 / Math.max(restoreRate, 1))));
        continue;
      }
      if (payload.errors?.length) {
        throw new Error(payload.errors[0]?.message ?? "Shopify query failed");
      }
      if (!payload.data) {
        throw new Error("Shopify query returned no data");
      }
      return payload.data;
    }
    throw new Error("Shopify query stayed throttled");
  }

  return { query };
}

async function enumerateQuery(
  client: ReturnType<typeof createClient>,
  query: string,
  limit: number,
): Promise<SelectorProduct[]> {
  const found: SelectorProduct[] = [];
  let cursor: string | null = null;

  while (found.length < limit) {
    const pageSize = Math.min(PAGE_SIZE, limit - found.length);
    const data: {
      products: {
        nodes: ProductNode[];
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
      };
    } = await client.query(
      `#graphql
      query SelectorProducts($query: String!, $first: Int!, $cursor: String) {
        products(first: $first, after: $cursor, query: $query) {
          nodes { id handle title }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      { query, first: pageSize, cursor },
    );

    for (const node of data.products.nodes) {
      const product = toMember(node);
      if (product) found.push(product);
      if (found.length >= limit) break;
    }

    if (
      !data.products.pageInfo.hasNextPage ||
      !data.products.pageInfo.endCursor
    ) {
      break;
    }
    cursor = data.products.pageInfo.endCursor;
  }

  return found;
}

async function productsByIds(
  client: ReturnType<typeof createClient>,
  productIds: string[],
): Promise<SelectorProduct[]> {
  const ordered: SelectorProduct[] = [];
  const gids = productIds
    .map(productGid)
    .filter((id): id is string => id !== null);

  for (let index = 0; index < gids.length; index += PAGE_SIZE) {
    const batch = gids.slice(index, index + PAGE_SIZE);
    const data = await client.query<{ nodes: Array<ProductNode | null> }>(
      `#graphql
      query SelectorProductsById($ids: [ID!]!) {
        nodes(ids: $ids) {
          ... on Product { id handle title status publishedAt }
        }
      }`,
      { ids: batch },
    );

    const byId = new Map<string, SelectorProduct>();
    for (const node of data.nodes) {
      if (!node || node.status !== "ACTIVE" || !node.publishedAt) continue;
      const product = toMember(node);
      if (product) byId.set(product.id, product);
    }

    for (const gid of batch) {
      const id = numericResourceId(gid);
      const product = id ? byId.get(id) : undefined;
      if (product) ordered.push(product);
    }
  }

  return ordered;
}

async function matchingProducts(
  client: ReturnType<typeof createClient>,
  selector: Selector,
  limit: number,
): Promise<SelectorProduct[]> {
  if (selector.mode === "products") {
    return (await productsByIds(client, selector.productIds)).slice(0, limit);
  }

  if (selector.mode === "collection") {
    const query = buildCollectionSearchQuery(selector.collectionIds);
    if (!query) return [];
    return enumerateQuery(client, query, limit);
  }

  const main = await enumerateQuery(
    client,
    buildGroupedSearchQuery(selector.groups, selector.match),
    limit,
  );

  if (selector.exceptMode === "products") {
    if (selector.exceptProductIds.length === 0) return main;
    const excluded = await productsByIds(client, selector.exceptProductIds);
    return subtractExcluded(main, [excluded.map((item) => item.id)]);
  }

  const collectionQuery = buildCollectionSearchQuery(
    selector.exceptCollectionIds,
  );
  if (!collectionQuery) return main;
  const excluded = await enumerateQuery(client, collectionQuery, limit);
  return subtractExcluded(main, [excluded.map((item) => item.id)]);
}

export async function enumerateSelector(
  admin: AdminGraphql,
  selector: Selector,
): Promise<SelectorMember[]> {
  const client = createClient(admin);
  const products = await matchingProducts(client, selector, ENUMERATE_LIMIT);
  return products.map((product) => ({
    id: product.id,
    handle: product.handle,
  }));
}

export async function previewSelector(
  admin: AdminGraphql,
  selector: Selector,
): Promise<SelectorPreview> {
  const client = createClient(admin);

  if (
    selector.mode === "conditions" &&
    ((selector.exceptMode === "products" &&
      selector.exceptProductIds.length === 0) ||
      (selector.exceptMode === "collection" &&
        selector.exceptCollectionIds.length === 0))
  ) {
    const query = buildGroupedSearchQuery(selector.groups, selector.match);
    const data = await client.query<{
      productsCount: { count: number };
      products: { nodes: ProductNode[] };
    }>(
      `#graphql
      query SelectorPreview($query: String!, $limit: Int!) {
        productsCount(query: $query, limit: $limit) { count }
        products(first: 10, query: $query) {
          nodes { id handle title }
        }
      }`,
      { query, limit: COUNT_LIMIT },
    );

    return {
      count: data.productsCount.count,
      first10: data.products.nodes
        .map(toMember)
        .filter((item): item is SelectorProduct => item !== null),
    };
  }

  const products = await matchingProducts(client, selector, ENUMERATE_LIMIT);
  return { count: products.length, first10: products.slice(0, 10) };
}

export async function listSelectorSuggestions(
  admin: AdminGraphql,
): Promise<SelectorSuggestions> {
  const client = createClient(admin);
  const data = await client.query<{
    collections: {
      nodes: {
        id: string;
        title: string;
        productsCount: { count: number } | null;
      }[];
    };
    productTypes: { nodes: string[] };
    productVendors: { nodes: string[] };
    productTags: { nodes: string[] };
  }>(
    `#graphql
    query SelectorSuggestions {
      collections(first: 50) {
        nodes { id title productsCount { count } }
      }
      productTypes(first: 250) { nodes }
      productVendors(first: 250) { nodes }
      productTags(first: 250) { nodes }
    }`,
  );

  return {
    collections: data.collections.nodes
      .map((collection) => ({
        id: numericResourceId(collection.id) ?? collection.id,
        title: collection.title,
        productCount: collection.productsCount?.count ?? 0,
      }))
      .sort((left, right) => right.productCount - left.productCount),
    productTypes: data.productTypes.nodes,
    vendors: data.productVendors.nodes,
    tags: data.productTags.nodes,
  };
}
