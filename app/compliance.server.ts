import { unauthenticated } from "./shopify.server";
import db from "./db.server";

/**
 * Result of the "is this shop still installed?" probe.
 * - "installed"   -> the app is still installed (merchant reinstalled): keep the data.
 * - "uninstalled" -> the app is gone (offline token revoked): redact the data.
 * - "unknown"     -> we could not tell; keep the data (safe default, never
 *                    delete a shop we are not sure about).
 */
export type InstallState = "installed" | "uninstalled" | "unknown";

/**
 * A probe that reports whether the app is still installed for a shop.
 * Injectable so it can be faked in tests.
 */
export type InstallStateProbe = (shop: string) => Promise<InstallState>;

/**
 * Probes the Shopify Admin API to determine whether the app is still installed
 * for this shop.
 *
 * The `shop/redact` webhook fires ~48h after uninstall. If the
 * `app/uninstalled` webhook was lost (server asleep, 5s timeout, deploy
 * restart, ...), `uninstalledAt` stays NULL and a naive guard would skip
 * redaction forever - the merchant's data would never be deleted, which is a
 * GDPR/privacy violation.
 *
 * The offline access token is the source of truth: when the app is uninstalled
 * Shopify revokes it, so an Admin API call fails with 401. If the call
 * succeeds, the app is installed (merchant reinstalled) and we must keep the
 * data.
 */
export const probeInstallState: InstallStateProbe = async (shop) => {
  let admin: Awaited<ReturnType<typeof unauthenticated.admin>>["admin"];

  try {
    // Throws SessionNotFoundError when there is no stored offline session,
    // which itself means the app is no longer installed.
    ({ admin } = await unauthenticated.admin(shop));
  } catch {
    console.warn(
      `No usable offline session for ${shop} - treating as uninstalled.`,
    );
    return "uninstalled";
  }

  try {
    const result = await admin.graphql(`#graphql
      query AppInstallProbe {
        shop {
          id
          name
        }
      }
    `);

    const status = result.status;
    if (status >= 200 && status < 300) {
      const body = (await result.json()) as {
        data?: { shop?: { id?: string } | null } | null;
        errors?: unknown;
      };

      if (body.errors) {
        console.error(
          `Admin API probe for ${shop} returned GraphQL errors.`,
          body.errors,
        );
        return "unknown";
      }

      if (body.data?.shop?.id) {
        return "installed";
      }

      return "unknown";
    }

    if (status === 401 || status === 403) {
      console.warn(
        `Admin API probe for ${shop} was rejected (${status}) - app is uninstalled.`,
      );
      return "uninstalled";
    }

    console.warn(
      `Admin API probe for ${shop} returned unexpected status ${status}.`,
    );
    return "unknown";
  } catch (error) {
    // Duck-typed check for the Shopify API error shape:
    // HttpResponseError exposes `response.code`.
    const code = (error as { response?: { code?: number } })?.response?.code;
    if (code === 401 || code === 403) {
      console.warn(
        `Admin API probe for ${shop} rejected (${code}) - app is uninstalled.`,
      );
      return "uninstalled";
    }

    console.error(`Admin API probe for ${shop} failed.`, error);
    return "unknown";
  }
};

/**
 * Handles the `shop/redact` compliance webhook.
 *
 * Idempotent: running it twice is safe, and it never deletes data for a shop
 * that is still installed.
 *
 * @param shop The myshopify.com domain of the shop
 * @param probe Optional install-state probe (defaults to the real Admin API probe)
 * @returns "redacted" | "skipped-installed" | "skipped-unknown" | "noop"
 */
export async function handleShopRedact(
  shop: string,
  probe: InstallStateProbe = probeInstallState,
): Promise<
  "redacted" | "skipped-installed" | "skipped-unknown" | "noop"
> {
  const existingShop = await db.shop.findUnique({
    where: { domain: shop },
  });

  // If shop does not exist or has already been deleted, nothing to do (idempotent)
  if (!existingShop) {
    console.log(`Shop ${shop} does not exist or was already redacted.`);
    return "noop";
  }

  if (existingShop.uninstalledAt === null) {
    // `uninstalledAt` is NULL. Either the merchant reinstalled within the 48h
    // window (keep the data), or we missed the `app/uninstalled` webhook
    // (must redact). Ask Shopify which one it is.
    const state = await probe(shop);

    if (state === "installed") {
      console.warn(
        `Shop ${shop} is still installed (reinstalled). Skipping redaction to protect active store.`,
      );
      return "skipped-installed";
    }

    if (state === "unknown") {
      // Never delete data we are not certain about.
      console.error(
        `Could not determine install state for ${shop}. Skipping redaction for safety.`,
      );
      return "skipped-unknown";
    }

    // state === "uninstalled": the uninstall webhook was lost, so the shop
    // record still looks active. Mark it uninstalled and redact.
    console.warn(
      `Shop ${shop} is no longer installed (missed app/uninstalled webhook). Proceeding with redaction.`,
    );
    await db.shop.update({
      where: { id: existingShop.id },
      data: { uninstalledAt: new Date() },
    });
  }

  // Safe to redact: shop is confirmed uninstalled
  await db.$transaction(async (tx) => {
    await tx.session.deleteMany({ where: { shop } });
    await tx.shop.deleteMany({ where: { domain: shop } });
  });

  console.log(`Successfully redacted data for shop ${shop}.`);
  return "redacted";
}
