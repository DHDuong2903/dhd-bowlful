import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");
const ROUTES_DIR = path.join(ROOT, "app", "routes");

const TOML_FILES = [
  "shopify.app.toml",
  "shopify.app.dev.toml",
  "shopify.app.production.toml",
];

type Subscription = {
  uri?: string;
  topics?: string[];
  complianceTopics?: string[];
  apiVersion?: string;
};

/**
 * Minimal TOML reader for the subset used by Shopify app config files:
 * - `key = "value"` scalars
 * - `[[webhooks.subscriptions]]` array-of-tables
 * - `key = [ "a", "b" ]` inline arrays
 */
function parseToml(filePath: string): {
  scalars: Record<string, string>;
  subscriptions: Subscription[];
} {
  const content = fs.readFileSync(filePath, "utf-8");
  const scalars: Record<string, string> = {};
  const subscriptions: Subscription[] = [];

  let current: Subscription | null = null;

  for (const rawLine of content.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    if (line === "[[webhooks.subscriptions]]") {
      current = {};
      subscriptions.push(current);
      continue;
    }

    // A new table header ends the current subscription block.
    if (line.startsWith("[") && line.endsWith("]")) {
      current = null;
      continue;
    }

    const match = line.match(/^([A-Za-z0-9_]+)\s*=\s*(.+)$/);
    if (!match) continue;

    const [, key, rawValue] = match;

    if (rawValue.startsWith("[")) {
      const items = rawValue
        .replace(/^\[/, "")
        .replace(/\]$/, "")
        .split(",")
        .map((item) => item.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);

      if (current && key === "topics") current.topics = items;
      if (current && key === "compliance_topics")
        current.complianceTopics = items;
      continue;
    }

    const value = rawValue.trim().replace(/^["']|["']$/g, "");

    if (current) {
      (current as Record<string, unknown>)[key] = value;
    } else {
      scalars[key] = value;
    }
  }

  return { scalars, subscriptions };
}

function routeFileExists(urlPath: string): boolean {
  // /webhooks/customers/data_request -> webhooks.customers.data_request.tsx
  const flatName = urlPath.replace(/^\//, "").replace(/\//g, ".");
  const candidates = [
    path.join(ROUTES_DIR, `${flatName}.tsx`),
    path.join(ROUTES_DIR, `${flatName}.ts`),
    // React Router flat routes: webhooks.customers.data_request.tsx
    path.join(ROUTES_DIR, `${flatName}.tsx`),
  ];
  return candidates.some((candidate) => fs.existsSync(candidate));
}

describe("Shopify app config (TOML) consistency", () => {
  it.each(TOML_FILES)("%s exists", (file) => {
    expect(fs.existsSync(path.join(ROOT, file))).toBe(true);
  });

  it.each(TOML_FILES)(
    "%s: every webhook uri has a matching route file",
    (file) => {
      const { subscriptions } = parseToml(path.join(ROOT, file));

      expect(subscriptions.length).toBeGreaterThan(0);

      for (const subscription of subscriptions) {
        expect(subscription.uri).toBeTruthy();
        expect(
          routeFileExists(subscription.uri!),
          `${file}: webhook uri "${subscription.uri}" has no route file in app/routes`,
        ).toBe(true);
      }
    },
  );

  it.each(TOML_FILES)(
    "%s: every compliance_topic has a matching route file",
    (file) => {
      const { subscriptions } = parseToml(path.join(ROOT, file));

      const complianceTopics = subscriptions.flatMap(
        (subscription) => subscription.complianceTopics ?? [],
      );

      // Shopify requires these three privacy compliance webhooks.
      expect(complianceTopics).toEqual(
        expect.arrayContaining([
          "customers/data_request",
          "customers/redact",
          "shop/redact",
        ]),
      );

      for (const topic of complianceTopics) {
        expect(
          routeFileExists(`/webhooks/${topic}`),
          `${file}: compliance topic "${topic}" has no route file in app/routes`,
        ).toBe(true);
      }
    },
  );

  it.each(TOML_FILES)(
    "%s: api_version is the supported stable version 2026-10",
    (file) => {
      const { scalars } = parseToml(path.join(ROOT, file));
      expect(scalars.api_version).toBe("2026-10");
    },
  );

  it.each(TOML_FILES)(
    "%s: requests read_products, write_app_proxy, and write_discounts",
    (file) => {
      const content = fs.readFileSync(path.join(ROOT, file), "utf-8");
      const scopeLine = content.match(/^scopes\s*=\s*"([^"]*)"/m);
      expect(scopeLine).not.toBeNull();
      expect(scopeLine![1].split(",").map((s) => s.trim())).toEqual([
        "read_products",
        "write_app_proxy",
        "write_discounts",
      ]);
    },
  );

  it.each(TOML_FILES)("%s: app proxy and product webhooks have routes", (file) => {
    const content = fs.readFileSync(path.join(ROOT, file), "utf-8");
    expect(content).toMatch(/\[app_proxy\]/);
    expect(content).toMatch(/url\s*=\s*"\/apps\/bowlful"/);
    expect(content).toMatch(/prefix\s*=\s*"apps"/);
    expect(content).toMatch(/subpath\s*=\s*"bowlful"/);
    expect(content).toContain("products/create");
    expect(content).toContain("products/update");
    expect(content).toContain("products/delete");
    expect(
      fs.existsSync(path.join(ROUTES_DIR, "apps.bowlful.offer.tsx")),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(ROUTES_DIR, "apps.bowlful.event.tsx")),
    ).toBe(true);
    expect(routeFileExists("/webhooks/products")).toBe(true);
  });

  it("theme app block files exist for the product page", () => {
    const extensionRoot = path.join(ROOT, "extensions", "theme-app-extension");
    expect(
      fs.existsSync(path.join(extensionRoot, "blocks", "offers.liquid")),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(extensionRoot, "assets", "bowlful.js")),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(extensionRoot, "assets", "bowlful.css")),
    ).toBe(true);
    const liquid = fs.readFileSync(
      path.join(extensionRoot, "blocks", "offers.liquid"),
      "utf-8",
    );
    expect(liquid).toContain("data-product-id");
    expect(liquid).toContain("data-root-url");
    expect(liquid).toContain("request.design_mode");
    expect(liquid).toContain("Preview only");
    const embed = fs.readFileSync(
      path.join(extensionRoot, "blocks", "offers-embed.liquid"),
      "utf-8",
    );
    expect(embed).toContain('"target": "body"');
    expect(embed).toContain("data-bf-source=\"embed\"");
    expect(embed).toContain('data-bf-page="cart_drawer"');
    expect(embed).toContain('"templates": ["*"]');
    const storefrontJs = fs.readFileSync(
      path.join(extensionRoot, "assets", "bowlful.js"),
      "utf-8",
    );
    const drawerJs = fs.readFileSync(
      path.join(extensionRoot, "assets", "bowlful-cart-drawer.js"),
      "utf-8",
    );
    expect(liquid).toContain('"javascript": "bowlful.js"');
    expect(embed).toContain('"javascript": "bowlful.js"');
    expect(embed).toContain("bowlful-cart-drawer.js");
    expect(embed).not.toContain('data-bf-page="cart"');
    expect(embed).not.toContain("data-product-id");
    expect(drawerJs).toContain(".drawer__footer");
    expect(drawerJs).toContain(".cart-drawer__summary");
    expect(drawerJs).toContain("data-bf-live");
    expect(storefrontJs).toContain("MutationObserver");
    expect(storefrontJs).toContain("BowlfulPrice");
    expect(liquid).toContain("bowlful-price.js");
    expect(embed).toContain("bowlful-price.js");
    expect(
      fs.readFileSync(
        path.join(extensionRoot, "assets", "bowlful-price.js"),
        "utf-8",
      ),
    ).toContain("_bowlful_offer");
    expect(
      fs.statSync(path.join(extensionRoot, "assets", "bowlful.js")).size,
    ).toBeLessThan(10000);
  });

  it("app/scopes.ts declares the same scopes as the TOML files", async () => {
    const { APP_SCOPES } = await import("../app/scopes");
    const content = fs.readFileSync(
      path.join(ROOT, "shopify.app.toml"),
      "utf-8",
    );
    const scopeLine = content.match(/^scopes\s*=\s*"([^"]*)"/m);

    expect([...APP_SCOPES]).toEqual(
      scopeLine![1].split(",").map((s) => s.trim()),
    );
  });

  it("the app does not depend on the SCOPES env var", () => {
    const source = fs.readFileSync(
      path.join(ROOT, "app", "shopify.server.ts"),
      "utf-8",
    );
    expect(source).not.toContain("process.env.SCOPES");
  });
});
