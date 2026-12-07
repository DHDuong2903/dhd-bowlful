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
  isModuleName,
  setModuleEnabled,
  type ModuleName,
} from "../modules.server";

const MODULE_LABELS: Record<ModuleName, string> = {
  finder: "Finder (Quiz)",
  bundles: "Bundles",
  recommendations: "Recommendations",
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

  await setModuleEnabled(session.shop, module, enabled);

  return { ok: true as const, module, enabled };
};

export default function AppIndex() {
  const { shop, modules } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();

  const pendingModule = fetcher.formData?.get("module");

  return (
    <s-page heading="Bowlful">
      <s-section heading="Overview">
        <s-paragraph>
          Welcome to Bowlful, the upsell toolkit for pet stores. Installed on{" "}
          <s-text>{shop}</s-text>.
        </s-paragraph>
      </s-section>

      <s-section heading="Modules">
        <s-paragraph>
          Each module can be enabled independently. Changes apply immediately.
        </s-paragraph>

        <s-stack direction="block" gap="base">
          {modules.map((module) => {
            const isPending = pendingModule === module.name;

            return (
              <s-box
                key={module.name}
                padding="base"
                borderWidth="base"
                borderRadius="base"
              >
                <s-stack direction="inline" gap="base">
                  <s-text>{module.label}</s-text>
                  <fetcher.Form method="post">
                    <input
                      type="hidden"
                      name="module"
                      value={module.name}
                    />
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

      <s-section heading="Next steps" slot="aside">
        <s-unordered-list>
          <s-list-item>Enable Finder to start building your quiz.</s-list-item>
          <s-list-item>
            Enable Bundles to create fixed product bundles on product pages.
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
