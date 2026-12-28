/**
 * The app's access scopes.
 *
 * This is the single source of truth in code. It must stay in sync with the
 * `scopes` value in `shopify.app.toml` / `shopify.app.dev.toml` /
 * `shopify.app.production.toml` - `test/config.test.ts` asserts that.
 *
 * Why a constant instead of the `SCOPES` env var:
 * this app uses Shopify-managed installation (token exchange), where the
 * scopes are declared in the TOML and applied when the app is deployed. The
 * `SCOPES` env var is only used by the classic OAuth flow, so requiring it in
 * production is an unnecessary source of drift between the deployed app and
 * the app configuration in the Partner Dashboard.
 */
export const APP_SCOPES = [
  "read_products",
  "write_app_proxy",
  "write_discounts",
] as const;

export type AppScope = (typeof APP_SCOPES)[number];
