/**
 * @typedef {import("../generated/api").CartInput} RunInput
 * @typedef {import("../generated/api").CartLinesDiscountsGenerateRunResult} CartLinesDiscountsGenerateRunResult
 */

/**
 * @param {RunInput} input
 * @returns {CartLinesDiscountsGenerateRunResult}
 */
export function cartLinesDiscountsGenerateRun(input) {
  const classes = input.discount?.discountClasses ?? [];
  if (!classes.includes("PRODUCT") || !input.cart?.lines?.length) {
    return { operations: [] };
  }

  const offers = readOffers(input.discount);
  if (offers.size === 0) return { operations: [] };

  const rate = Number(input.presentmentCurrencyRate);
  const candidates = [];

  for (const line of input.cart.lines) {
    const offerId = line.bowlfulOffer?.value;
    const productId = productIdOf(line);
    if (!offerId || !productId) continue;
    const offer = offers.get(offerId);
    if (!offer || !offer.ids.has(productId)) continue;

    const value = discountValue(offer, rate);
    if (!value) continue;
    candidates.push({
      message: "Upsell discount",
      targets: [{ cartLine: { id: line.id } }],
      value,
    });
  }

  if (candidates.length === 0) return { operations: [] };

  return {
    operations: [
      {
        productDiscountsAdd: {
          candidates,
          selectionStrategy: "ALL",
        },
      },
    ],
  };
}

function readOffers(discount) {
  const offers = new Map();
  for (let index = 1; index <= 8; index += 1) {
    const payload = discount?.[`bowlful${index}`]?.jsonValue;
    const rows = Array.isArray(payload?.offers) ? payload.offers : [];
    for (const row of rows) {
      if (!row || typeof row.id !== "string") continue;
      if (row.type !== "percent" && row.type !== "amount") continue;
      const current = offers.get(row.id) ?? {
        type: row.type,
        value: String(row.value ?? ""),
        ids: new Set(),
      };
      for (const id of row.ids ?? []) current.ids.add(String(id));
      offers.set(row.id, current);
    }
  }
  return offers;
}

function productIdOf(line) {
  const merchandise = line.merchandise;
  if (!merchandise || merchandise.__typename !== "ProductVariant") return null;
  const gid = merchandise.product?.id;
  if (typeof gid !== "string") return null;
  const parts = gid.split("/");
  return parts[parts.length - 1] || null;
}

function discountValue(offer, rate) {
  if (offer.type === "percent") {
    const percent = Number(offer.value);
    if (!Number.isFinite(percent) || percent < 1 || percent > 100) return null;
    return { percentage: { value: String(percent) } };
  }
  const amount = Number(offer.value);
  const factor = Number.isFinite(rate) && rate > 0 ? rate : 1;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const converted = Math.round(amount * factor * 100) / 100;
  if (converted <= 0) return null;
  return {
    fixedAmount: {
      amount: converted.toFixed(2),
      appliesToEachItem: true,
    },
  };
}
