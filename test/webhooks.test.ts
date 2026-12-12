import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createHmac } from "crypto";
import type { ActionFunctionArgs } from "react-router";

import db from "../app/db.server";
import { handleShopRedact } from "../app/compliance.server";
import {
  ensureShopRecord,
  IMPLEMENTED_MODULES,
  isModuleImplemented,
  isModuleName,
  MODULE_NAMES,
} from "../app/modules.server";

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
    const { action } =
      await import("../app/routes/webhooks.customers.data_request");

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
    const { action } =
      await import("../app/routes/webhooks.customers.data_request");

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
    const { action } = await import("../app/routes/webhooks.customers.redact");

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
    const { action } = await import("../app/routes/webhooks.customers.redact");

    const body = JSON.stringify({
      customer: { id: 42 },
      shop_domain: testShop,
    });
    const request = buildWebhookRequest("customers/redact", body);

    const response = await action(actionArgs(request));

    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(200);
  });

  it("rejects a shop/redact webhook with an invalid HMAC (401)", async () => {
    const { action } = await import("../app/routes/webhooks.shop.redact");

    const body = JSON.stringify({ shop_id: 1, shop_domain: testShop });
    const request = buildWebhookRequest("shop/redact", body, {
      hmac: "not-a-valid-hmac",
    });

    const response = await action(actionArgs(request)).catch(
      (error: unknown) => error,
    );

    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(401);
  });

  it("accepts a shop/redact webhook with a valid HMAC (200) and deletes shop data", async () => {
    const { action } = await import("../app/routes/webhooks.shop.redact");
    const shop = await ensureShopRecord(testShop);
    await db.moduleConfig.create({
      data: { shopId: shop.id, module: "finder", enabled: true },
    });

    const body = JSON.stringify({ shop_id: 1, shop_domain: testShop });
    const request = buildWebhookRequest("shop/redact", body);

    const response = await action(actionArgs(request));

    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(200);
    expect(await db.shop.count({ where: { domain: testShop } })).toBe(0);
    expect(await db.moduleConfig.count({ where: { shopId: shop.id } })).toBe(0);
  });
});

describe("shop/redact deletion semantics", () => {
  beforeEach(async () => {
    await db.session.deleteMany({ where: { shop: testShop } });
    await db.shop.deleteMany({ where: { domain: testShop } });
  });

  afterEach(async () => {
    await db.session.deleteMany({ where: { shop: testShop } });
    await db.shop.deleteMany({ where: { domain: testShop } });
  });

  it("deletes shop, modules, and sessions even when uninstalledAt is null (missed uninstall webhook)", async () => {
    const shop = await ensureShopRecord(testShop);
    await db.moduleConfig.create({
      data: { shopId: shop.id, module: "finder", enabled: true },
    });
    await db.session.create({
      data: {
        id: `offline_${testShop}`,
        shop: testShop,
        state: "active",
        accessToken: "test-token",
        isOnline: false,
      },
    });

    const result = await handleShopRedact(testShop);

    expect(result).toBe("redacted");
    expect(await db.shop.count({ where: { domain: testShop } })).toBe(0);
    expect(await db.moduleConfig.count({ where: { shopId: shop.id } })).toBe(0);
    expect(await db.session.count({ where: { shop: testShop } })).toBe(0);
  });

  it("deletes shop data when uninstalledAt is set (normal path)", async () => {
    const shop = await ensureShopRecord(testShop);
    await db.shop.update({
      where: { id: shop.id },
      data: { uninstalledAt: new Date() },
    });

    const result = await handleShopRedact(testShop);

    expect(result).toBe("redacted");
    expect(await db.shop.count({ where: { domain: testShop } })).toBe(0);
  });

  it("deletes orphan sessions even when the shop row is already gone", async () => {
    await db.session.create({
      data: {
        id: `offline_${testShop}`,
        shop: testShop,
        state: "active",
        accessToken: "orphan-token",
        isOnline: false,
      },
    });

    const result = await handleShopRedact(testShop);

    expect(result).toBe("redacted");
    expect(await db.session.count({ where: { shop: testShop } })).toBe(0);
  });

  it("is idempotent: a second run returns noop and does not throw", async () => {
    await ensureShopRecord(testShop);

    const first = await handleShopRedact(testShop);
    const second = await handleShopRedact(testShop);

    expect(first).toBe("redacted");
    expect(second).toBe("noop");
  });
});

describe("ModuleName constants and implementation guard", () => {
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

  it("keeps unimplemented modules disabled from dashboard toggles", () => {
    for (const moduleName of MODULE_NAMES) {
      expect(isModuleImplemented(moduleName)).toBe(
        IMPLEMENTED_MODULES.includes(moduleName),
      );
    }
    expect(IMPLEMENTED_MODULES).toEqual([]);
  });
});
