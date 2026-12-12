import db from "./db.server";

/**
 * Canonical list of Bowlful modules.
 * Use this constant for runtime validation and the derived type for compile-time checks.
 */
export const MODULE_NAMES = [
  "finder",
  "bundles",
  "recommendations",
  "pet_profile",
  "reorder",
] as const;

export type ModuleName = (typeof MODULE_NAMES)[number];

/**
 * Modules that have a real implementation and may be toggled by merchants.
 * Unimplemented modules stay in `MODULE_NAMES` (and the `ModuleConfig` schema)
 * but have their dashboard toggle hidden so the app never exposes controls for
 * features that do not exist yet.
 */
export const IMPLEMENTED_MODULES: readonly ModuleName[] = [];

/**
 * Runtime type guard: is the given string a known module?
 */
export function isModuleName(value: unknown): value is ModuleName {
  return (
    typeof value === "string" &&
    (MODULE_NAMES as readonly string[]).includes(value)
  );
}

/**
 * Returns true only if the module is shipped and ready to be toggled in Admin.
 */
export function isModuleImplemented(module: ModuleName): boolean {
  return IMPLEMENTED_MODULES.includes(module);
}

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
 * Ensures a shop record exists and is marked as active.
 *
 * READ-THEN-WRITE on purpose: the admin layout loader runs on every admin page
 * load, and an unconditional `upsert` would issue an UPDATE (and bump
 * `updated_at`) on every single request. We only write when the state actually
 * needs to change:
 *  - shop row missing      -> INSERT (first install)
 *  - shop was uninstalled  -> UPDATE `uninstalled_at = null` (reinstall)
 *  - shop already active   -> no DB write at all
 */
export async function ensureShopRecord(shopDomain: string) {
  if (!shopDomain) {
    throw new Error("ensureShopRecord requires a shop domain");
  }

  const existing = await db.shop.findUnique({
    where: { domain: shopDomain },
  });

  if (!existing) {
    return await db.shop.create({
      data: {
        domain: shopDomain,
        installedAt: new Date(),
        uninstalledAt: null,
      },
    });
  }

  if (existing.uninstalledAt !== null) {
    // Reinstall: reactivate the shop.
    return await db.shop.update({
      where: { id: existing.id },
      data: { uninstalledAt: null },
    });
  }

  // Already active - no write.
  return existing;
}

/**
 * Backwards-compatible alias for {@link ensureShopRecord}.
 */
export const upsertShopRecord = ensureShopRecord;

/**
 * Enables or disables a module for a shop, validating the module name first.
 */
export async function setModuleEnabled(
  shopDomain: string,
  module: string,
  enabled: boolean,
): Promise<void> {
  if (!isModuleName(module)) {
    throw new Error(
      `Unknown module "${module}". Expected one of: ${MODULE_NAMES.join(", ")}`,
    );
  }

  const shop = await ensureShopRecord(shopDomain);

  await db.moduleConfig.upsert({
    where: {
      shopId_module: {
        shopId: shop.id,
        module,
      },
    },
    create: {
      shopId: shop.id,
      module,
      enabled,
      settings: {},
    },
    update: {
      enabled,
    },
  });
}
