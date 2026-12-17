export type OfferCandidate = {
  id: string;
  handle: string;
};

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
  triggerIds: string[];
  recommend: OfferCandidate[];
};

export type SelectedOffer = {
  offerId: string;
  title: string;
  limit: number;
  skipInCart: boolean;
  orderMode: "auto" | "manual";
  candidates: OfferCandidate[];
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

  const winner = active.find((offer) => offer.triggerIds.includes(productId));
  if (!winner) return null;

  const excluded = new Set(winner.excludedIds);
  const candidates = orderCandidates(
    winner,
    winner.recommend.filter(
      (item) => item.id !== productId && !excluded.has(item.id),
    ),
  );

  return {
    offerId: winner.id,
    title: winner.title,
    limit: winner.limit,
    skipInCart: winner.skipInCart,
    orderMode: winner.orderMode === "manual" ? "manual" : "auto",
    candidates: candidates.slice(0, CANDIDATE_LIMIT),
  };
}
