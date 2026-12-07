import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createHmac } from "crypto";
import type { ActionFunctionArgs } from "react-router";

import db from "../app/db.server";
import { handleShopRedact } from "../app/compliance.server";
import { ensureShopRecord, isModuleName, MODULE_NAMES } from "../app/modules.server";

const API_SECRET = process.env.SHOPIFY_API_SECRET || "test-api-secret";
const testShop = "test-pet-store.myshopify.com";

function base64Hmac(body: string, secret = API_SECRET) {
  return createHmac("sha256", secret).update(body, "utf8").digest("base64");
}

function buildWebhookRequest(
  topic: string,
  body: string,
  options: { hmac?: string; domain?: string } = {},
) {
  const headers = new Headers({
    "content-type": "application/json",
    "X-Shopify-Topic": topic,
    "X-Shopify-Shop-Domain": options.domain ?? testShop,
    "X-Shopify-Hmac-Sha256": options.hmac ?? base64Hmac(body),
    "X-Shopify-API-Version": "2026-10",
    "X-Shopify-Webhook-Id": `test-webhook-${topic}-${Date.now()}`,
  });

  return new Request("https://example.com/webhooks/test", {
    method: "POST",
    headers,
    body,
  });
}

function actionArgs(request: Request): ActionFunctionArgs {
  return { request, params: {}, context: {} } as unknown as ActionFunctionArgs;
}

describe("Compliance webhook authentication", () => {
  beforeEach(async () => {
    await db.session.deleteMany({ where: { shop: testShop } });
    await db.shop.deleteMany({ where: { domain: testShop } });
  });

  afterEach(async () => {
    await db.session.deleteMany({ where: { shop: testShop } });
    await db.shop.deleteMany({ where: { domain: testShop } });
  });

  it("rejects a customers/data_request webhook with an invalid HMAC (401)", async () => {
    const { action } = await import(
      "../app/routes/webhooks.customers.data_request"
    );

    const body = JSON.stringify({
      customer: { id: 42 },
      shop_domain: testShop,
    });
    const request = buildWebhookRequest("customers/data_request", body, {
      hmac: "not-a-valid-hmac",
    });

    const response = await action(actionArgs(request)).catch(
      (error: unknown) => error,
    );

    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(401);
  });

  it("accepts a customers/data_request webhook with a valid HMAC (200)", async () => {
    const { action } = await import(
      "../app/routes/webhooks.customers.data_request"
    );

    const body = JSON.stringify({
      customer: { id: 42 },
      shop_domain: testShop,
    });
    const request = buildWebhookRequest("customers/data_request", body);

    const response = await action(actionArgs(request));

    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(200);
  });

  it("rejects a customers/redact webhook with an invalid HMAC (401)", async () => {
    const { action } = await import(
      "../app/routes/webhooks.customers.redact"
    );

    const body = JSON.stringify({
      customer: { id: 42 },
      shop_domain: testShop,
    });
    const request = buildWebhookRequest("customers/redact", body, {
      hmac: "not-a-valid-hmac",
    });

    const response = await action(actionArgs(request)).catch(
      (error: unknown) => error,
    );

    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(401);
  });

  it("accepts a customers/redact webhook with a valid HMAC (200)", async () => {
    const { action } = await import(
      "../app/routes/webhooks.customers.redact"
    );

    const body = JSON.stringify({
      customer: { id: 42 },
      shop_domain: testShop,
    });
    const request = buildWebhookRequest("customers/redact", body);

    const response = await action(actionArgs(request));

    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(200);
  });
});

describe("shop/redact guard when the app/uninstalled webhook was lost", () => {
  beforeEach(async () => {
    await db.session.deleteMany({ where: { shop: testShop } });
    await db.shop.deleteMany({ where: { domain: testShop } });
  });

  afterEach(async () => {
    await db.session.deleteMany({ where: { shop: testShop } });
    await db.shop.deleteMany({ where: { domain: testShop } });
  });

  it("redacts the shop when the app is no longer installed (missed uninstall webhook)", async () => {
    // Shop record exists and still looks ACTIVE (uninstalledAt === null),
    // because the app/uninstalled webhook never arrived.
    const shop = await ensureShopRecord(testShop);
    await db.moduleConfig.create({
      data: { shopId: shop.id, module: "finder", enabled: true },
    });

    const result = await handleShopRedact(testShop, async () => "uninstalled");

    expect(result).toBe("redacted");
    expect(await db.shop.count({ where: { domain: testShop } })).toBe(0);
    expect(await db.moduleConfig.count({ where: { shopId: shop.id } })).toBe(0);
  });

  it("keeps the data when the app is still installed (merchant reinstalled)", async () => {
    const shop = await ensureShopRecord(testShop);
    await db.moduleConfig.create({
      data: { shopId: shop.id, module: "finder", enabled: true },
    });

    const result = await handleShopRedact(testShop, async () => "installed");

    expect(result).toBe("skipped-installed");
    expect(await db.shop.count({ where: { domain: testShop } })).toBe(1);
    expect(
      await db.moduleConfig.count({ where: { shopId: shop.id } }),
    ).toBe(1);
  });

  it("keeps the data when the install state cannot be determined", async () => {
    const shop = await ensureShopRecord(testShop);

    const result = await handleShopRedact(testShop, async () => "unknown");

    expect(result).toBe("skipped-unknown");
    expect(await db.shop.count({ where: { domain: testShop } })).toBe(1);
    expect(shop.id).toBeTruthy();
  });

  it("redacts without probing when uninstalledAt is already set (normal path)", async () => {
    const shop = await ensureShopRecord(testShop);
    await db.shop.update({
      where: { id: shop.id },
      data: { uninstalledAt: new Date() },
    });

    let probed = false;
    const result = await handleShopRedact(testShop, async () => {
      probed = true;
      return "installed";
    });

    expect(result).toBe("redacted");
    expect(probed).toBe(false);
    expect(await db.shop.count({ where: { domain: testShop } })).toBe(0);
  });

  it("is idempotent: a second run does not throw", async () => {
    await ensureShopRecord(testShop);

    const first = await handleShopRedact(testShop, async () => "uninstalled");
    const second = await handleShopRedact(testShop, async () => "uninstalled");

    expect(first).toBe("redacted");
    expect(second).toBe("noop");
  });
});

describe("ModuleName constants", () => {
  it("exposes the canonical module list", () => {
    expect(MODULE_NAMES).toEqual([
      "finder",
      "bundles",
      "recommendations",
      "pet_profile",
      "reorder",
    ]);
  });

  it("recognises known module names", () => {
    expect(isModuleName("finder")).toBe(true);
    expect(isModuleName("bundles")).toBe(true);
  });

  it("rejects unknown module names", () => {
    expect(isModuleName("not_a_module")).toBe(false);
    expect(isModuleName("")).toBe(false);
    expect(isModuleName(undefined)).toBe(false);
  });
});
