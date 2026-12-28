import db from "./db.server";

/**
 * Canonical list of Bowlful modules.
 * Use this constant for runtime validation and the derived type for compile-time checks.
 */
export const MODULE_NAMES = [
  "finder",
  "bundles",
  "offers",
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
export const IMPLEMENTED_MODULES: readonly ModuleName[] = ["offers"];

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
 *  - shop row missing      -> INSERT (first install) and create Offers enabled
 *  - shop was uninstalled  -> UPDATE `uninstalled_at = null` (reinstall) and enable Offers
 *  - shop already active   -> create the Offers config only when it is missing
 */
export async function ensureShopRecord(shopDomain: string) {
  if (!shopDomain) {
    throw new Error("ensureShopRecord requires a shop domain");
  }

  const existing = await db.shop.findUnique({
    where: { domain: shopDomain },
  });

  if (!existing) {
    const created = await db.shop.create({
      data: {
        domain: shopDomain,
        installedAt: new Date(),
        uninstalledAt: null,
      },
    });
    await ensureOffersModule(created.id, true);
    return created;
  }

  if (existing.uninstalledAt !== null) {
    // Reinstall: reactivate the shop and turn Offers back on.
    const reinstalled = await db.shop.update({
      where: { id: existing.id },
      data: { uninstalledAt: null },
    });
    await ensureOffersModule(reinstalled.id, true);
    return reinstalled;
  }

  await ensureOffersModule(existing.id, false);
  return existing;
}

async function ensureOffersModule(shopId: string, enableOnInstall: boolean) {
  const current = await db.moduleConfig.findUnique({
    where: { shopId_module: { shopId, module: "offers" } },
  });

  if (!current) {
    await db.moduleConfig.create({
      data: {
        shopId,
        module: "offers",
        enabled: true,
        settings: {},
      },
    });
    return;
  }

  if (enableOnInstall && !current.enabled) {
    await db.moduleConfig.update({
      where: { id: current.id },
      data: { enabled: true },
    });
  }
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
