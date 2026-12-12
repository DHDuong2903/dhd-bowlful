import db from "./db.server";

/**
 * Handles the `shop/redact` compliance webhook.
 *
 * Shopify delivers `shop/redact` ~48 hours after an app is uninstalled.
 * Policy: delete all stored data for the shop unconditionally in a single
 * transaction — no Admin API probe, no token-refresh heuristics.
 *
 * Trade-off: in the rare case a merchant uninstalls and reinstalls within the
 * 48-hour window, their app configuration is cleared and they simply re-scan
 * their catalog. That is far safer and simpler than trying to infer install
 * state from expiring access tokens (where 401/403 can be ambiguous).
 *
 * Idempotent: running it twice (or for an unknown shop) returns `"noop"` and
 * never throws. Deleting the `Shop` row cascades to `ModuleConfig` and any
 * other shop-scoped tables.
 */
export async function handleShopRedact(
  shop: string,
): Promise<"redacted" | "noop"> {
  const { deletedSessions, deletedShops } = await db.$transaction(
    async (tx) => {
      const sessions = await tx.session.deleteMany({ where: { shop } });
      const shops = await tx.shop.deleteMany({ where: { domain: shop } });
      return {
        deletedSessions: sessions.count,
        deletedShops: shops.count,
      };
    },
  );

  if (deletedSessions === 0 && deletedShops === 0) {
    console.log(`Shop ${shop} does not exist or was already redacted.`);
    return "noop";
  }

  console.log(
    `Redacted shop ${shop} (shops: ${deletedShops}, sessions: ${deletedSessions}).`,
  );
  return "redacted";
}
