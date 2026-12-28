export type DiscountType = "none" | "percent" | "amount";

export const DISCOUNT_METAFIELD_LIMIT = 9500;
export const DISCOUNT_METAFIELD_COUNT = 8;
export const DISCOUNT_METAFIELD_KEYS = Array.from(
  { length: DISCOUNT_METAFIELD_COUNT },
  (_, index) => `bowlful-${index + 1}`,
);

export type DiscountOfferConfig = {
  id: string;
  type: "percent" | "amount";
  value: string;
  ids: string[];
};

export function parseDiscountType(value: unknown): DiscountType {
  return value === "percent" || value === "amount" ? value : "none";
}

export function normalizeDiscountValue(
  type: DiscountType,
  value: unknown,
): string | null {
  if (type === "none") return null;
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (type === "percent") {
    if (!/^\d+$/.test(raw)) return null;
    const percent = Number(raw);
    if (!Number.isInteger(percent) || percent < 1 || percent > 100) return null;
    return String(percent);
  }
  if (!/^\d+(\.\d{1,3})?$/.test(raw)) return null;
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return raw;
}

export function currencySymbol(currencyCode: string | null): string {
  if (!currencyCode) return "";
  try {
    const parts = new Intl.NumberFormat("en", {
      style: "currency",
      currency: currencyCode,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    return parts.find((part) => part.type === "currency")?.value ?? currencyCode;
  } catch {
    return currencyCode;
  }
}

export function discountedAmount(
  price: number,
  type: DiscountType,
  value: string | null,
  rate = 1,
): number | null {
  if (!Number.isFinite(price) || price < 0) return null;
  if (type === "percent") {
    const percent = Number(value);
    if (!Number.isFinite(percent) || percent < 1 || percent > 100) return null;
    return Math.max(0, Math.round(price * (100 - percent)) / 100);
  }
  if (type === "amount") {
    const amount = Number(value);
    const factor = Number.isFinite(rate) && rate > 0 ? rate : 1;
    if (!Number.isFinite(amount) || amount <= 0) return null;
    return Math.max(0, Math.round((price - amount * factor) * 100) / 100);
  }
  return null;
}

export function packDiscountMetafields(offers: DiscountOfferConfig[]): string[] {
  const buckets: DiscountOfferConfig[][] = Array.from(
    { length: DISCOUNT_METAFIELD_COUNT },
    () => [],
  );
  let bucket = 0;

  const fits = (index: number, next: DiscountOfferConfig[]) =>
    JSON.stringify({ offers: next }).length <= DISCOUNT_METAFIELD_LIMIT;

  for (const offer of offers) {
    let remaining = offer.ids.slice();
    if (remaining.length === 0) continue;
    while (remaining.length > 0) {
      if (bucket >= DISCOUNT_METAFIELD_COUNT) {
        throw new Error("DISCOUNT_CONFIG_TOO_LARGE");
      }
      const current = buckets[bucket] ?? [];
      let low = 1;
      let high = remaining.length;
      let take = 0;
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const candidate = [
          ...current,
          {
            id: offer.id,
            type: offer.type,
            value: offer.value,
            ids: remaining.slice(0, mid),
          },
        ];
        if (fits(bucket, candidate)) {
          take = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      if (take === 0) {
        if (current.length === 0) throw new Error("DISCOUNT_CONFIG_TOO_LARGE");
        bucket += 1;
        continue;
      }
      current.push({
        id: offer.id,
        type: offer.type,
        value: offer.value,
        ids: remaining.slice(0, take),
      });
      buckets[bucket] = current;
      remaining = remaining.slice(take);
      if (remaining.length > 0) bucket += 1;
    }
  }

  return buckets.map((items) => JSON.stringify({ offers: items }));
}
