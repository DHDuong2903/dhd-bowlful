import db from "./db.server";

export type ModuleName = "finder" | "bundles" | "recommendations" | "pet_profile" | "reorder" | string;

/**
 * Checks if a specific module is enabled for a given shop domain.
 * @param shopDomain The myshopify.com domain of the shop
 * @param module The module identifier (e.g. 'finder', 'bundles')
 * @returns Promise<boolean> true if shop is active (not uninstalled) and module is enabled
 */
export async function isModuleEnabled(
  shopDomain: string,
  module: ModuleName,
): Promise<boolean> {
  if (!shopDomain || !module) {
    return false;
  }

  const shop = await db.shop.findUnique({
    where: { domain: shopDomain },
    include: {
      modules: {
        where: { module },
      },
    },
  });

  // If shop does not exist or has uninstalled, module is not enabled
  if (!shop || shop.uninstalledAt !== null) {
    return false;
  }

  const config = shop.modules[0];
  return Boolean(config?.enabled);
}

/**
 * Helper to ensure a shop record exists and is marked as active.
 * Used during auth/installation.
 */
export async function upsertShopRecord(shopDomain: string) {
  return await db.shop.upsert({
    where: { domain: shopDomain },
    create: {
      domain: shopDomain,
      installedAt: new Date(),
      uninstalledAt: null,
    },
    update: {
      uninstalledAt: null,
    },
  });
}
