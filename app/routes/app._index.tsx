import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import { useFetcher, useLoaderData, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import {
  MODULE_NAMES,
  isModuleImplemented,
  isModuleName,
  setModuleEnabled,
  type ModuleName,
} from "../modules.server";

const MODULE_LABELS: Record<ModuleName, string> = {
  recommendations: "Recommendations",
  finder: "Finder (Quiz)",
  bundles: "Bundles",
  pet_profile: "Pet Profile",
  reorder: "Reorder",
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const modules = await db.moduleConfig.findMany({
    where: { shop: { domain: shop } },
  });

  const byName = new Map(modules.map((m) => [m.module, m.enabled]));

  return {
    shop,
    modules: MODULE_NAMES.map((name) => ({
      name,
      label: MODULE_LABELS[name],
      enabled: byName.get(name) ?? false,
      implemented: isModuleImplemented(name),
    })),
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  const formData = await request.formData();
  const module = formData.get("module");
  const enabled = formData.get("enabled") === "true";

  if (!isModuleName(module)) {
    return { ok: false as const, error: `Unknown module "${module}"` };
  }

  if (!isModuleImplemented(module)) {
    return {
      ok: false as const,
      error: `Module "${module}" is not available yet.`,
    };
  }

  await setModuleEnabled(session.shop, module, enabled);

  return { ok: true as const, module, enabled };
};

export default function AppIndex() {
  const { shop, modules } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();

  const pendingModule = fetcher.formData?.get("module");
  const availableModules = modules.filter((m) => m.implemented);
  const upcomingModules = modules.filter((m) => !m.implemented);

  return (
    <s-page heading="Bowlful">
      <s-section heading="Overview">
        <s-paragraph>
          Bowlful is connected to <s-text type="strong">{shop}</s-text>.
        </s-paragraph>
      </s-section>

      {availableModules.length > 0 ? (
        <s-section heading="Modules">
          <s-paragraph>
            Enable or disable each module independently. Changes apply
            immediately.
          </s-paragraph>

          <s-stack direction="block" gap="base">
            {availableModules.map((module) => {
              const isPending = pendingModule === module.name;

              return (
                <s-box
                  key={module.name}
                  padding="base"
                  borderWidth="base"
                  borderRadius="base"
                >
                  <s-stack
                    direction="inline"
                    gap="base"
                    justifyContent="space-between"
                    alignItems="center"
                  >
                    <s-text>{module.label}</s-text>
                    <fetcher.Form method="post">
                      <input type="hidden" name="module" value={module.name} />
                      <input
                        type="hidden"
                        name="enabled"
                        value={module.enabled ? "false" : "true"}
                      />
                      <s-button
                        type="submit"
                        variant={module.enabled ? "secondary" : "primary"}
                        {...(isPending ? { loading: true } : {})}
                      >
                        {module.enabled ? "Disable" : "Enable"}
                      </s-button>
                    </fetcher.Form>
                  </s-stack>
                </s-box>
              );
            })}
          </s-stack>
        </s-section>
      ) : null}

      {upcomingModules.length > 0 ? (
        <s-section heading="Coming soon">
          <s-paragraph>
            These modules are in development and will be unlocked as they ship.
          </s-paragraph>

          <s-stack direction="block" gap="small">
            {upcomingModules.map((module) => (
              <s-box
                key={module.name}
                padding="base"
                borderWidth="base"
                borderRadius="base"
              >
                <s-stack
                  direction="inline"
                  gap="base"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <s-text color="subdued">{module.label}</s-text>
                  <s-badge tone="neutral">Coming soon</s-badge>
                </s-stack>
              </s-box>
            ))}
          </s-stack>
        </s-section>
      ) : null}

      <s-section heading="Status" slot="aside">
        <s-unordered-list>
          <s-list-item>
            Store connection and permissions are active.
          </s-list-item>
          <s-list-item>
            Next up: catalog sync, product groups, and storefront
            recommendations.
          </s-list-item>
        </s-unordered-list>
      </s-section>
    </s-page>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
