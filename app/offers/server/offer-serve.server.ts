import { z } from "zod";
import db from "../../db.server";
import { isModuleEnabled } from "../../modules.server";
import { unauthenticated } from "../../shopify.server";
import { numericResourceId } from "../model/search-query";
import {
  selectOfferForCart,
  selectOfferForProduct,
  type SelectableOffer,
  type SelectedOffer,
} from "../engine/offer-selection";
import { parsePlacements } from "../model/offer-form";
import { parseOfferStyle } from "../model/offer-style";
import { parseButtonRuns, parseTitleRuns } from "../model/title-runs";
import { refreshOfferMembers } from "./offers.server";

const STALE_MS = 30 * 60 * 1000;
const EVENT_WINDOW_MS = 60 * 1000;
const EVENT_LIMIT = 60;

const eventSchema = z.object({
  offerId: z.string().trim().min(1).max(64),
  type: z.enum(["impression", "add_to_cart"]),
});

const eventHits = new Map<string, number[]>();

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

export function parseProductId(value: string | null): string | null {
  if (!value) return null;
  return numericResourceId(value);
}

export function parseProductIds(value: string | null): string[] {
  if (!value) return [];
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const part of value.split(",")) {
    const id = numericResourceId(part);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
    if (ids.length >= 100) break;
  }
  return ids;
}

export async function markActiveOffersDirty(shopDomain: string) {
  const shop = await db.shop.findUnique({
    where: { domain: shopDomain },
    select: { id: true },
  });
  if (!shop) return;
  await db.offer.updateMany({
    where: { shopId: shop.id, status: "active" },
    data: { membersDirty: true },
  });
}

export async function refreshOffersInBackground(
  shopDomain: string,
  shopId: string,
  offerIds: string[],
) {
  try {
    const { admin } = await unauthenticated.admin(shopDomain);
    for (const offerId of offerIds) {
      await refreshOfferMembers(admin, shopId, offerId);
    }
  } catch {
    // A missing or expired offline token is not an uninstall.
  }
}

async function loadSelectableOffers(
  shopDomain: string,
): Promise<SelectableOffer[] | null> {
  if (!(await isModuleEnabled(shopDomain, "offers"))) return null;

  const shop = await db.shop.findUnique({
    where: { domain: shopDomain },
    select: { id: true },
  });
  if (!shop) return null;

  const offers = await db.offer.findMany({
    where: { shopId: shop.id, status: "active" },
    orderBy: [{ priority: "asc" }, { id: "asc" }],
    include: { members: true },
  });

  const staleBefore = Date.now() - STALE_MS;
  const refreshIds = offers
    .filter((offer) => {
      const stale =
        !offer.membersRefreshedAt ||
        offer.membersRefreshedAt.getTime() < staleBefore;
      return offer.membersDirty || stale;
    })
    .map((offer) => offer.id);

  if (refreshIds.length > 0) {
    void refreshOffersInBackground(shopDomain, shop.id, refreshIds);
  }

  return offers.map((offer) => ({
    id: offer.id,
    status: offer.status,
    priority: offer.priority,
    title: offer.title,
    titleRuns: parseTitleRuns(offer.titleRich),
    buttonText: offer.buttonText,
    buttonRuns: parseButtonRuns(offer.buttonRich),
    limit: offer.limit,
    skipInCart: offer.skipInCart,
    orderMode: offer.orderMode,
    order: stringArray(offer.order),
    excludedIds: stringArray(offer.excludedIds),
    placements: parsePlacements(offer.placements),
    discountType:
      offer.discountType === "percent" || offer.discountType === "amount"
        ? offer.discountType
        : "none",
    discountValue: offer.discountValue,
    style: parseOfferStyle(offer.style),
    triggerIds: offer.members
      .filter((member) => member.side === "trigger")
      .map((member) => member.productId),
    recommend: offer.members
      .filter((member) => member.side === "recommend")
      .map((member) => ({
        id: member.productId,
        handle: member.handle ?? "",
      }))
      .sort((left, right) =>
        left.id.localeCompare(right.id, undefined, { numeric: true }),
      ),
  }));
}

export async function serveOffer(
  shopDomain: string,
  productId: string,
): Promise<SelectedOffer | { offerId: null }> {
  const offers = await loadSelectableOffers(shopDomain);
  if (!offers) return { offerId: null };
  return withShopCurrency(
    shopDomain,
    selectOfferForProduct(offers, productId) ?? { offerId: null },
  );
}

export async function serveCartOffer(
  shopDomain: string,
  productIds: string[],
  placement: "cart_page" | "cart_drawer" = "cart_page",
): Promise<SelectedOffer | { offerId: null }> {
  const offers = await loadSelectableOffers(shopDomain);
  if (!offers) return { offerId: null };
  return withShopCurrency(
    shopDomain,
    selectOfferForCart(offers, productIds, placement) ?? { offerId: null },
  );
}

async function withShopCurrency<T extends { offerId: string | null }>(
  shopDomain: string,
  payload: T,
): Promise<T> {
  if (!payload.offerId || !("discountType" in payload)) return payload;
  const shop = await db.shop.findUnique({
    where: { domain: shopDomain },
    select: { currencyCode: true },
  });
  return { ...payload, shopCurrency: shop?.currencyCode ?? null };
}

export function resetEventRateLimit() {
  eventHits.clear();
}

function allowShopEvent(shopDomain: string, now = Date.now()) {
  const recent = (eventHits.get(shopDomain) ?? []).filter(
    (time) => now - time < EVENT_WINDOW_MS,
  );
  if (recent.length >= EVENT_LIMIT) {
    eventHits.set(shopDomain, recent);
    return false;
  }
  recent.push(now);
  eventHits.set(shopDomain, recent);
  return true;
}

function utcDay(now = new Date()) {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}

export async function recordOfferEvent(shopDomain: string, input: unknown) {
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return { status: 400 as const };
  if (!allowShopEvent(shopDomain)) return { status: 429 as const };

  const shop = await db.shop.findUnique({
    where: { domain: shopDomain },
    select: { id: true },
  });
  if (!shop) return { status: 404 as const };

  const offer = await db.offer.findFirst({
    where: { id: parsed.data.offerId, shopId: shop.id },
    select: { id: true, firstViewAt: true },
  });
  if (!offer) return { status: 404 as const };

  const day = utcDay();
  const impression = parsed.data.type === "impression";
  await db.offerStatDaily.upsert({
    where: { offerId_day: { offerId: offer.id, day } },
    create: {
      offerId: offer.id,
      day,
      impressions: impression ? 1 : 0,
      addToCarts: impression ? 0 : 1,
    },
    update: impression
      ? { impressions: { increment: 1 } }
      : { addToCarts: { increment: 1 } },
  });

  if (impression && !offer.firstViewAt) {
    await db.offer.updateMany({
      where: { id: offer.id, firstViewAt: null },
      data: { firstViewAt: new Date() },
    });
  }

  return { status: 200 as const };
}

export async function readEventInput(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return await request.json();
    } catch {
      return null;
    }
  }

  const form = await request.formData();
  return {
    offerId: String(form.get("offerId") ?? ""),
    type: String(form.get("type") ?? ""),
  };
}
