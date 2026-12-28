import type { Prisma } from "@prisma/client";
import db from "../../db.server";
import { ensureShopRecord } from "../../modules.server";
import { parseSelector, type Selector } from "../model/selector";
import {
  enumerateSelector,
  listSelectorSuggestions,
  previewSelector,
  type AdminGraphql,
  type SelectorSuggestions,
} from "../engine/selector-engine";
import { numericResourceId } from "../model/search-query";
import {
  parsePlacements,
  prioritiesFromOrder,
  selectorSummary,
  type OfferInput,
} from "../model/offer-form";
import { parseOfferStyle } from "../model/offer-style";
import {
  normalizeDiscountValue,
  parseDiscountType,
} from "../model/offer-discount";
import { syncShopDiscount } from "./discount-sync.server";
import {
  DEFAULT_BUTTON_TEXT,
  parseButtonRuns,
  parseTitleRuns,
  runsToPlainText,
} from "../model/title-runs";

export type OfferRecord = {
  id: string;
  name: string;
  status: string;
  priority: number;
  trigger: Selector;
  recommend: Selector;
  orderMode: "auto" | "manual";
  order: string[];
  excludedIds: string[];
  limit: number;
  skipInCart: boolean;
  title: string;
  firstViewAt: string | null;
  membersDirty: boolean;
  triggerSummary: string;
  recommendSummary: string;
  views: number;
  added: number;
  needsAttention: boolean;
};

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

function readSelector(value: unknown): Selector {
  return parseSelector(value);
}

export async function shopForDomain(domain: string) {
  return ensureShopRecord(domain);
}

export async function listOffers(shopId: string): Promise<OfferRecord[]> {
  const offers = await db.offer.findMany({
    where: { shopId },
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
    include: {
      stats: true,
      members: true,
    },
  });

  return offers.map((offer) => {
    const triggerCount = offer.members.filter((member) => member.side === "trigger").length;
    const recommendCount = offer.members.filter((member) => member.side === "recommend").length;
    return {
      id: offer.id,
      name: offer.name,
      status: offer.status,
      priority: offer.priority,
      trigger: readSelector(offer.trigger),
      recommend: readSelector(offer.recommend),
      orderMode: offer.orderMode === "manual" ? "manual" : "auto",
      order: stringArray(offer.order),
      excludedIds: stringArray(offer.excludedIds),
      limit: offer.limit,
      skipInCart: offer.skipInCart,
      title: offer.title,
      firstViewAt: offer.firstViewAt?.toISOString() ?? null,
      membersDirty: offer.membersDirty,
      triggerSummary: selectorSummary(offer.trigger),
      recommendSummary: selectorSummary(offer.recommend),
      views: offer.stats.reduce((sum, row) => sum + row.impressions, 0),
      added: offer.stats.reduce((sum, row) => sum + row.addToCarts, 0),
      needsAttention:
        !offer.membersDirty && (triggerCount === 0 || recommendCount === 0),
    };
  });
}

export async function getOffer(shopId: string, id: string) {
  const offer = await db.offer.findFirst({
    where: { id, shopId },
    include: { members: true },
  });
  if (!offer) return null;
  return {
    id: offer.id,
    name: offer.name,
    status: offer.status,
    priority: offer.priority,
    trigger: readSelector(offer.trigger),
    recommend: readSelector(offer.recommend),
    orderMode: offer.orderMode === "manual" ? ("manual" as const) : ("auto" as const),
    order: stringArray(offer.order),
    excludedIds: stringArray(offer.excludedIds),
    limit: offer.limit,
    skipInCart: offer.skipInCart,
    discountType: parseDiscountType(offer.discountType),
    discountValue: offer.discountValue ?? "",
    placements: parsePlacements(offer.placements),
    title: offer.title,
    titleRich: parseTitleRuns(offer.titleRich),
    buttonText: offer.buttonText,
    buttonRich: parseButtonRuns(offer.buttonRich),
    style: parseOfferStyle(offer.style),
    firstViewAt: offer.firstViewAt?.toISOString() ?? null,
    membersDirty: offer.membersDirty,
    members: offer.members.map((member) => ({
      side: member.side,
      productId: member.productId,
      handle: member.handle,
    })),
  };
}

export async function saveOffer(
  shopId: string,
  id: string | null,
  input: OfferInput,
) {
  const titleRuns = parseTitleRuns(input.titleRich);
  const plainTitle = runsToPlainText(titleRuns).trim();
  const buttonRuns = parseButtonRuns(input.buttonRich);
  const plainButton = runsToPlainText(buttonRuns).trim();
  const data = {
    name: input.name.trim(),
    title: plainTitle || input.title.trim() || "You might also need",
    titleRich: titleRuns as Prisma.InputJsonValue,
    buttonText:
      plainButton ||
      (input.buttonText ?? "").trim() ||
      DEFAULT_BUTTON_TEXT,
    buttonRich: buttonRuns as Prisma.InputJsonValue,
    status: input.status,
    trigger: parseSelector(input.trigger) as Prisma.InputJsonValue,
    recommend: parseSelector(input.recommend) as Prisma.InputJsonValue,
    orderMode: input.orderMode,
    order: input.order.slice(0, 50) as Prisma.InputJsonValue,
    excludedIds: input.excludedIds as Prisma.InputJsonValue,
    limit: input.limit,
    skipInCart: input.skipInCart,
    discountType: parseDiscountType(input.discountType),
    discountValue: normalizeDiscountValue(
      parseDiscountType(input.discountType),
      input.discountValue,
    ),
    placements: parsePlacements(input.placements) as Prisma.InputJsonValue,
    style: parseOfferStyle(input.style) as Prisma.InputJsonValue,
    membersDirty: true,
  };

  if (!id) {
    const last = await db.offer.findFirst({
      where: { shopId },
      orderBy: { priority: "desc" },
      select: { priority: true },
    });
    return db.offer.create({
      data: {
        shopId,
        priority: (last?.priority ?? -1) + 1,
        type: "cross_sell",
        ...data,
      },
    });
  }

  const existing = await db.offer.findFirst({ where: { id, shopId } });
  if (!existing) return null;
  return db.offer.update({
    where: { id },
    data,
  });
}

export async function saveOfferPriorities(shopId: string, ids: string[]) {
  const owned = await db.offer.findMany({
    where: { shopId, id: { in: ids } },
    select: { id: true },
  });
  const ownedIds = new Set(owned.map((offer) => offer.id));
  const ordered = ids.filter((id) => ownedIds.has(id));

  await db.$transaction(
    prioritiesFromOrder(ordered).map(({ id, priority }) =>
      db.offer.updateMany({
        where: { id, shopId },
        data: { priority },
      }),
    ),
  );
}

export async function canActivateSelectors(
  admin: AdminGraphql,
  triggerInput: unknown,
  recommendInput: unknown,
  excludedIds: string[],
) {
  const trigger = await enumerateSelector(admin, parseSelector(triggerInput));
  const excluded = new Set(excludedIds);
  const recommend = (
    await enumerateSelector(admin, parseSelector(recommendInput))
  ).filter((member) => !excluded.has(member.id));
  if (trigger.length === 0 || recommend.length === 0) {
    return {
      ok: false as const,
      error: "No products match yet. Check the spelling or try fewer conditions.",
    };
  }
  return { ok: true as const };
}

export async function enumerateForToggle(
  admin: AdminGraphql,
  shopId: string,
  id: string,
) {
  const offer = await db.offer.findFirst({ where: { id, shopId } });
  if (!offer) return { ok: false as const, error: "Offer not found." };
  const trigger = await enumerateSelector(admin, readSelector(offer.trigger));
  const excluded = new Set(stringArray(offer.excludedIds));
  const recommend = (
    await enumerateSelector(admin, readSelector(offer.recommend))
  ).filter((member) => !excluded.has(member.id));
  if (trigger.length === 0 || recommend.length === 0) {
    return {
      ok: false as const,
      error: "No products match yet. Check the spelling or try fewer conditions.",
    };
  }
  return { ok: true as const };
}

export async function deleteOffer(
  shopId: string,
  id: string,
  admin?: AdminGraphql,
) {
  const result = await db.offer.deleteMany({ where: { id, shopId } });
  if (result.count > 0 && admin) await syncShopDiscount(admin, shopId);
  return result.count > 0;
}

export async function setOfferStatus(
  shopId: string,
  id: string,
  status: "active" | "inactive",
  admin?: AdminGraphql,
) {
  const offer = await db.offer.findFirst({ where: { id, shopId } });
  if (!offer) return { ok: false as const, error: "Offer not found." };
  await db.offer.update({ where: { id }, data: { status } });
  if (admin) await syncShopDiscount(admin, shopId);
  return { ok: true as const };
}

const REFRESH_LOCK_MS = 5 * 60 * 1000;

export async function refreshOfferMembers(
  admin: AdminGraphql,
  shopId: string,
  offerId: string,
  waitForExisting = false,
) {
  let refreshComplete = false;
  while (!refreshComplete) {
    const offer = await db.offer.findFirst({ where: { id: offerId, shopId } });
    if (!offer) return { refreshed: false as const };
    if (waitForExisting && !offer.membersDirty) {
      await syncShopDiscount(admin, shopId);
      return { refreshed: true as const };
    }

    const lockExpiredBefore = new Date(Date.now() - REFRESH_LOCK_MS);
    const claimed = await db.offer.updateMany({
      where: {
        id: offerId,
        shopId,
        OR: [
          { membersRefreshingAt: null },
          { membersRefreshingAt: { lt: lockExpiredBefore } },
        ],
      },
      data: { membersRefreshingAt: new Date() },
    });
    if (claimed.count === 0) {
      if (!waitForExisting) {
        return { refreshed: false as const, locked: true as const };
      }
      await new Promise<void>((resolve) => setTimeout(resolve, 250));
      continue;
    }

    const locked = await db.offer.findUnique({
      where: { id: offerId },
      select: { updatedAt: true },
    });
    const startedUpdatedAt = locked?.updatedAt ?? offer.updatedAt;

    try {
      const trigger = await enumerateSelector(admin, readSelector(offer.trigger));
      const recommend = await enumerateSelector(
        admin,
        readSelector(offer.recommend),
      );

      await db.$transaction(async (tx) => {
        await tx.offerMember.deleteMany({ where: { offerId } });
        const rows = [
          ...trigger.map((member) => ({
            offerId,
            side: "trigger",
            productId: member.id,
            handle: null,
          })),
          ...recommend.map((member) => ({
            offerId,
            side: "recommend",
            productId: member.id,
            handle: member.handle,
          })),
        ];
        for (let index = 0; index < rows.length; index += 250) {
          await tx.offerMember.createMany({
            data: rows.slice(index, index + 250),
          });
        }
        const current = await tx.offer.findUnique({
          where: { id: offerId },
          select: { updatedAt: true },
        });
        const unchanged =
          current?.updatedAt.getTime() === startedUpdatedAt.getTime();
        await tx.offer.update({
          where: { id: offerId },
          data: {
            membersDirty: unchanged ? false : true,
            membersRefreshedAt: new Date(),
            membersRefreshingAt: null,
          },
        });
      });

      if (!waitForExisting) {
        await syncShopDiscount(admin, shopId);
        return { refreshed: true as const };
      }
      const current = await db.offer.findFirst({
        where: { id: offerId, shopId },
        select: { membersDirty: true },
      });
      if (!current) return { refreshed: false as const };
      refreshComplete = !current.membersDirty;
    } catch (error) {
      await db.offer.updateMany({
        where: { id: offerId },
        data: { membersRefreshingAt: null, membersDirty: true },
      });
      throw error;
    }
  }
  await syncShopDiscount(admin, shopId);
  return { refreshed: true as const };
}

export async function loadSuggestions(
  admin: AdminGraphql,
): Promise<SelectorSuggestions> {
  return listSelectorSuggestions(admin);
}

export async function previewOfferSelector(
  admin: AdminGraphql,
  selector: unknown,
) {
  return previewSelector(admin, parseSelector(selector));
}

export async function listSelectorProducts(
  admin: AdminGraphql,
  selector: unknown,
) {
  const products = await enumerateSelector(admin, parseSelector(selector));
  return withProductDetails(admin, products);
}

export type ProductCard = {
  id: string;
  handle: string;
  title: string;
  image: string | null;
  imageAlt: string;
  price: string;
  priceAmount: number;
  currencyCode: string;
  variantCount: number;
};

export type ProductVariantCard = {
  id: string;
  title: string;
  available: boolean;
  priceAmount: number;
  currencyCode: string;
};

export async function listProductVariants(
  admin: AdminGraphql,
  productIds: string[],
): Promise<Record<string, ProductVariantCard[]>> {
  const ids = [...new Set(productIds)]
    .map((id) => numericResourceId(id))
    .filter((id): id is string => Boolean(id))
    .map((id) => `gid://shopify/Product/${id}`);
  if (ids.length === 0) return {};

  const response = await admin.graphql(
    `#graphql
    query OfferProductVariants($ids: [ID!]!) {
      shop { currencyCode }
      nodes(ids: $ids) {
        ... on Product {
          id
          variants(first: 250) {
            nodes { id title availableForSale price }
          }
        }
      }
    }`,
    { variables: { ids } },
  );
  const payload = (await response.json()) as {
    data?: {
      shop?: { currencyCode?: string | null } | null;
      nodes: Array<{
        id: string;
        variants?: {
          nodes: Array<{
            id: string;
            title: string;
            availableForSale: boolean;
            price?: string | null;
          }>;
        } | null;
      } | null>;
    };
  };
  const currencyCode = payload.data?.shop?.currencyCode ?? "USD";

  return Object.fromEntries(
    (payload.data?.nodes ?? [])
      .filter((node): node is NonNullable<typeof node> => Boolean(node))
      .map((node) => [
        numericResourceId(node.id) ?? node.id,
        (node.variants?.nodes ?? []).map((variant) => ({
          id: numericResourceId(variant.id) ?? variant.id,
          title: variant.title,
          available: variant.availableForSale,
          priceAmount: Number(variant.price ?? 0),
          currencyCode,
        })),
      ]),
  );
}

export async function withProductDetails(
  admin: AdminGraphql,
  products: { id: string; handle: string; title?: string }[],
): Promise<ProductCard[]> {
  const cards: ProductCard[] = [];
  for (let index = 0; index < products.length; index += 50) {
    const batch = products.slice(index, index + 50);
    const ids = batch
      .map((product) => numericResourceId(product.id))
      .filter((id): id is string => Boolean(id))
      .map((id) => `gid://shopify/Product/${id}`);
    if (ids.length === 0) continue;

    const response = await admin.graphql(
      `#graphql
      query OfferProductCards($ids: [ID!]!) {
        nodes(ids: $ids) {
          ... on Product {
            id
            handle
            title
            featuredMedia {
              preview { image { url altText } }
            }
            variantsCount { count }
            priceRangeV2 { minVariantPrice { amount currencyCode } }
          }
        }
      }`,
      { variables: { ids } },
    );
    const payload = (await response.json()) as {
      data?: {
        nodes: Array<{
          id: string;
          handle: string;
          title: string;
          featuredMedia?: { preview?: { image?: { url: string; altText?: string | null } | null } | null } | null;
          variantsCount?: { count: number } | null;
          priceRangeV2?: { minVariantPrice?: { amount: string; currencyCode: string } | null } | null;
        } | null>;
      };
    };
    const byId = new Map(
      (payload.data?.nodes ?? [])
        .filter((node): node is NonNullable<typeof node> => Boolean(node))
        .map((node) => [numericResourceId(node.id) ?? node.id, node]),
    );
    for (const product of batch) {
      const node = byId.get(product.id);
      const money = node?.priceRangeV2?.minVariantPrice;
      cards.push({
        id: product.id,
        handle: node?.handle ?? product.handle,
        title: node?.title ?? product.title ?? product.handle,
        image: node?.featuredMedia?.preview?.image?.url ?? null,
        imageAlt: node?.featuredMedia?.preview?.image?.altText ?? node?.title ?? product.handle,
        variantCount: node?.variantsCount?.count ?? 0,
        priceAmount: money ? Number(money.amount) : 0,
        currencyCode: money?.currencyCode ?? "USD",
        price: money
          ? new Intl.NumberFormat("en", {
              style: "currency",
              currency: money.currencyCode,
            }).format(Number(money.amount))
          : "",
      });
    }
  }
  return cards;
}

export async function searchShopProducts(admin: AdminGraphql, query: string) {
  const response = await admin.graphql(
    `#graphql
    query OfferProductSearch($query: String!) {
      products(first: 10, query: $query) {
        nodes { id handle title }
      }
    }`,
    { variables: { query } },
  );
  const payload = (await response.json()) as {
    data?: { products: { nodes: { id: string; handle: string; title: string }[] } };
  };
  return (payload.data?.products.nodes ?? []).map((node) => ({
    id: numericResourceId(node.id) ?? node.id,
    handle: node.handle,
    title: node.title,
  }));
}

export async function checkOfferProduct(
  admin: AdminGraphql,
  shopId: string,
  offerId: string,
  productId: string,
  draft?: { trigger: unknown; recommend: unknown; excludedIds: string[]; limit: number; orderMode: string; order: string[] },
) {
  const offers = await db.offer.findMany({
    where: { shopId, status: "active" },
    orderBy: { priority: "asc" },
    include: { members: true },
  });

  const current = await db.offer.findFirst({
    where: { id: offerId, shopId },
    include: { members: true },
  });

  const triggerIds = async (offer: { id: string; trigger: unknown; members: { side: string; productId: string }[] }) => {
    if (draft && offer.id === offerId) {
      const members = await enumerateSelector(admin, parseSelector(draft.trigger));
      return new Set(members.map((member) => member.id));
    }
    return new Set(
      offer.members
        .filter((member) => member.side === "trigger")
        .map((member) => member.productId),
    );
  };

  const currentTrigger = current
    ? await triggerIds(current)
    : new Set(
        (
          await enumerateSelector(admin, parseSelector(draft?.trigger))
        ).map((member) => member.id),
      );

  if (!currentTrigger.has(productId)) {
    return {
      kind: "not_applicable" as const,
      message:
        "This offer doesn't apply. The product isn't in 'When a customer views'.",
    };
  }

  for (const offer of offers) {
    const ids = await triggerIds(offer);
    if (!ids.has(productId)) continue;
    if (offer.id !== offerId) {
      return {
        kind: "other" as const,
        message: `Another offer applies first: ${offer.name} (priority ${offer.priority + 1}).`,
        offerId: offer.id,
        name: offer.name,
      };
    }
    break;
  }

  const recommendSource = draft
    ? await enumerateSelector(admin, parseSelector(draft.recommend))
    : (current?.members ?? [])
        .filter((member) => member.side === "recommend")
        .map((member) => ({
          id: member.productId,
          handle: member.handle ?? "",
        }));
  const excluded = new Set(draft?.excludedIds ?? stringArray(current?.excludedIds));
  let candidates = recommendSource.filter(
    (member) => member.id !== productId && !excluded.has(member.id),
  );
  if ((draft?.orderMode ?? current?.orderMode) === "manual") {
    const order = draft?.order ?? stringArray(current?.order);
    const rank = new Map(order.map((id, index) => [id, index]));
    candidates = candidates.slice().sort((left, right) => {
      const leftRank = rank.get(left.id) ?? Number.MAX_SAFE_INTEGER;
      const rightRank = rank.get(right.id) ?? Number.MAX_SAFE_INTEGER;
      return leftRank - rightRank;
    });
  }
  const limit = draft?.limit ?? current?.limit ?? 4;
  const cards = await withProductDetails(admin, candidates.slice(0, limit));
  return {
    kind: "applies" as const,
    message: "This offer applies. Customers would see:",
    products: cards,
  };
}
