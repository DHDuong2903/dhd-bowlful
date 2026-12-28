export type OfferCandidate = {
  id: string;
  handle: string;
};

import type { OfferStyle } from "../model/offer-style";
import type { TitleRun } from "../model/title-runs";

export type SelectableOffer = {
  id: string;
  status: string;
  priority: number;
  title: string;
  limit: number;
  skipInCart: boolean;
  orderMode: string;
  order: string[];
  excludedIds: string[];
  placements?: string[];
  triggerIds: string[];
  recommend: OfferCandidate[];
  style?: OfferStyle;
  titleRuns?: TitleRun[];
  buttonText?: string;
  buttonRuns?: TitleRun[];
  discountType?: "none" | "percent" | "amount";
  discountValue?: string | null;
};

export type SelectedOffer = {
  offerId: string;
  title: string;
  titleRuns: TitleRun[];
  buttonText: string;
  buttonRuns: TitleRun[];
  limit: number;
  skipInCart: boolean;
  orderMode: "auto" | "manual";
  candidates: OfferCandidate[];
  style: OfferStyle;
  discountType: "none" | "percent" | "amount";
  discountValue: string | null;
  shopCurrency: string | null;
};

const CANDIDATE_LIMIT = 24;

export function stableShuffle<T>(items: T[], seedText: string): T[] {
  const copy = items.slice();
  let seed = hashSeed(seedText) || 1;
  for (let index = copy.length - 1; index > 0; index -= 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const swap = seed % (index + 1);
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function showsOn(offer: SelectableOffer, placement: string): boolean {
  const placements = offer.placements ?? ["product_page"];
  return placements.includes(placement);
}

function toSelected(
  offer: SelectableOffer,
  candidates: OfferCandidate[],
): SelectedOffer {
  return {
    offerId: offer.id,
    title: offer.title,
    titleRuns: offer.titleRuns ?? [],
    buttonText: offer.buttonText || "Add",
    buttonRuns: offer.buttonRuns ?? [],
    limit: offer.limit,
    skipInCart: offer.skipInCart,
    orderMode: offer.orderMode === "manual" ? "manual" : "auto",
    candidates: candidates.slice(0, CANDIDATE_LIMIT),
    style: offer.style ?? {},
    discountType: offer.discountType ?? "none",
    discountValue: offer.discountValue ?? null,
    shopCurrency: null,
  };
}

function orderCandidates(
  offer: SelectableOffer,
  candidates: OfferCandidate[],
): OfferCandidate[] {
  if (offer.orderMode !== "manual") {
    return stableShuffle(candidates, offer.id);
  }

  const rank = new Map(offer.order.map((id, index) => [id, index]));
  return candidates
    .map((item, index) => ({ item, index }))
    .sort((left, right) => {
      const leftRank = rank.get(left.item.id);
      const rightRank = rank.get(right.item.id);
      if (leftRank != null && rightRank != null) return leftRank - rightRank;
      if (leftRank != null) return -1;
      if (rightRank != null) return 1;
      return left.index - right.index;
    })
    .map((entry) => entry.item);
}

export function selectOfferForProduct(
  offers: SelectableOffer[],
  productId: string,
): SelectedOffer | null {
  const active = offers
    .filter((offer) => offer.status === "active")
    .slice()
    .sort(
      (left, right) =>
        left.priority - right.priority || left.id.localeCompare(right.id),
    );

  const winner = active.find(
    (offer) =>
      showsOn(offer, "product_page") && offer.triggerIds.includes(productId),
  );
  if (!winner) return null;

  const excluded = new Set(winner.excludedIds);
  const candidates = orderCandidates(
    winner,
    winner.recommend.filter(
      (item) => item.id !== productId && !excluded.has(item.id),
    ),
  );

  return toSelected(winner, candidates);
}

export function selectOfferForCart(
  offers: SelectableOffer[],
  productIds: string[],
  placement: "cart_page" | "cart_drawer" = "cart_page",
): SelectedOffer | null {
  if (productIds.length === 0) return null;
  const cartIds = new Set(productIds);
  const active = offers
    .filter((offer) => offer.status === "active")
    .slice()
    .sort(
      (left, right) =>
        left.priority - right.priority || left.id.localeCompare(right.id),
    );

  const winner = active.find(
    (offer) =>
      showsOn(offer, placement) &&
      offer.triggerIds.some((id) => cartIds.has(id)),
  );
  if (!winner) return null;

  const excluded = new Set(winner.excludedIds);
  const candidates = orderCandidates(
    winner,
    winner.recommend.filter(
      (item) => !cartIds.has(item.id) && !excluded.has(item.id),
    ),
  );

  return toSelected(winner, candidates);
}
