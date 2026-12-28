import { createHmac } from "crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import db from "../app/db.server";
import { ensureShopRecord } from "../app/modules.server";
import { refreshOfferMembers } from "../app/offers/server/offers.server";
import {
  markActiveOffersDirty,
  parseProductIds,
  recordOfferEvent,
  refreshOffersInBackground,
  resetEventRateLimit,
  serveCartOffer,
  serveOffer,
} from "../app/offers/server/offer-serve.server";

const testShop = "offers-o4.myshopify.com";

const products = {
  mode: "products" as const,
  productIds: ["10"],
};

function loaderArgs(request: Request): LoaderFunctionArgs {
  return { request, params: {}, context: {} } as unknown as LoaderFunctionArgs;
}

function actionArgs(request: Request): ActionFunctionArgs {
  return { request, params: {}, context: {} } as unknown as ActionFunctionArgs;
}

function signProxy(params: Record<string, string>) {
  const secret = process.env.SHOPIFY_API_SECRET || "";
  const message = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("");
  return createHmac("sha256", secret).update(message).digest("hex");
}

function proxyRequest(
  path: string,
  params: Record<string, string>,
  init: RequestInit = {},
) {
  const search = new URLSearchParams({
    ...params,
    signature: signProxy(params),
  });
  return new Request(`https://example.com${path}?${search.toString()}`, init);
}

function webhookRequest(body: string, hmac?: string) {
  const secret = process.env.SHOPIFY_API_SECRET || "test-api-secret";
  const headers = new Headers({
    "content-type": "application/json",
    "X-Shopify-Topic": "products/update",
    "X-Shopify-Shop-Domain": testShop,
    "X-Shopify-Hmac-Sha256":
      hmac ?? createHmac("sha256", secret).update(body, "utf8").digest("base64"),
    "X-Shopify-API-Version": "2026-10",
    "X-Shopify-Webhook-Id": `product-${Date.now()}`,
  });
  return new Request("https://example.com/webhooks/products", {
    method: "POST",
    headers,
    body,
  });
}

async function seedOffer(
  shopId: string,
  data: {
    name: string;
    priority: number;
    status?: string;
    triggerIds?: string[];
    recommend?: { id: string; handle: string }[];
    order?: string[];
    excludedIds?: string[];
    orderMode?: string;
    placements?: string[];
    discountType?: string;
    discountValue?: string | null;
  },
) {
  return db.offer.create({
    data: {
      shopId,
      name: data.name,
      status: data.status ?? "active",
      priority: data.priority,
      trigger: products,
      recommend: products,
      orderMode: data.orderMode ?? "manual",
      order: data.order ?? [],
      excludedIds: data.excludedIds ?? [],
      placements: data.placements ?? ["product_page"],
      discountType: data.discountType ?? "none",
      discountValue: data.discountValue ?? null,
      membersDirty: false,
      membersRefreshedAt: new Date(),
      members: {
        create: [
          ...(data.triggerIds ?? ["10"]).map((productId) => ({
            side: "trigger",
            productId,
          })),
          ...(data.recommend ?? [
            { id: "21", handle: "treats" },
            { id: "22", handle: "toy" },
          ]).map((item) => ({
            side: "recommend",
            productId: item.id,
            handle: item.handle,
          })),
        ],
      },
    },
  });
}

describe("O4 offer serving", () => {
  beforeEach(async () => {
    resetEventRateLimit();
    await db.session.deleteMany({ where: { shop: testShop } });
    await db.shop.deleteMany({ where: { domain: testShop } });
  });

  afterEach(async () => {
    await db.session.deleteMany({ where: { shop: testShop } });
    await db.shop.deleteMany({ where: { domain: testShop } });
  });

  it("returns the winning offer candidates for a product", async () => {
    const shop = await ensureShopRecord(testShop);
    await seedOffer(shop.id, {
      name: "Later",
      priority: 1,
      recommend: [{ id: "30", handle: "later" }],
    });
    const winner = await seedOffer(shop.id, {
      name: "First",
      priority: 0,
      order: ["22", "21"],
      excludedIds: [],
    });

    const payload = await serveOffer(testShop, "10");
    expect(payload).toMatchObject({
      offerId: winner.id,
      title: "You might also need",
      limit: 4,
      skipInCart: true,
      orderMode: "manual",
      discountType: "none",
      discountValue: null,
    });
    expect("candidates" in payload && payload.candidates.map((item) => item.id)).toEqual([
      "22",
      "21",
    ]);
  });

  it("returns the offer discount and shop currency in the proxy payload", async () => {
    const shop = await ensureShopRecord(testShop);
    await db.shop.update({
      where: { id: shop.id },
      data: { currencyCode: "USD" },
    });
    const offer = await seedOffer(shop.id, {
      name: "Discounted",
      priority: 0,
      discountType: "percent",
      discountValue: "10",
    });

    const payload = await serveOffer(testShop, "10");
    expect(payload).toMatchObject({
      offerId: offer.id,
      discountType: "percent",
      discountValue: "10",
      shopCurrency: "USD",
    });
  });

  it("serves a cart offer only when cart placement is on", async () => {
    const shop = await ensureShopRecord(testShop);
    await seedOffer(shop.id, {
      name: "Product only",
      priority: 0,
      placements: ["product_page"],
    });
    expect(await serveCartOffer(testShop, ["10"])).toEqual({ offerId: null });

    const cartOffer = await seedOffer(shop.id, {
      name: "Cart",
      priority: 1,
      placements: ["product_page", "cart_page"],
      recommend: [
        { id: "21", handle: "treats" },
        { id: "10", handle: "food" },
      ],
    });
    const payload = await serveCartOffer(testShop, ["10"]);
    expect(payload).toMatchObject({ offerId: cartOffer.id });
    expect(
      "candidates" in payload && payload.candidates.map((item) => item.id),
    ).toEqual(["21"]);
  });

  it("serves a cart drawer offer only when drawer placement is on", async () => {
    const shop = await ensureShopRecord(testShop);
    await seedOffer(shop.id, {
      name: "Cart page only",
      priority: 0,
      placements: ["product_page", "cart_page"],
    });
    expect(await serveCartOffer(testShop, ["10"], "cart_drawer")).toEqual({
      offerId: null,
    });

    const drawerOffer = await seedOffer(shop.id, {
      name: "Drawer",
      priority: 1,
      placements: ["product_page", "cart_drawer"],
      recommend: [
        { id: "21", handle: "treats" },
        { id: "10", handle: "food" },
      ],
    });
    const payload = await serveCartOffer(testShop, ["10"], "cart_drawer");
    expect(payload).toMatchObject({ offerId: drawerOffer.id });
  });

  it("parses unique numeric cart product ids", () => {
    expect(parseProductIds("10, 11,10,abc")).toEqual(["10", "11"]);
    expect(parseProductIds("")).toEqual([]);
  });

  it("returns null when the module is disabled", async () => {
    const shop = await ensureShopRecord(testShop);
    await seedOffer(shop.id, { name: "First", priority: 0 });
    await db.moduleConfig.update({
      where: { shopId_module: { shopId: shop.id, module: "offers" } },
      data: { enabled: false },
    });

    expect(await serveOffer(testShop, "10")).toEqual({ offerId: null });
  });

  it("returns null when no offer matches", async () => {
    const shop = await ensureShopRecord(testShop);
    await seedOffer(shop.id, { name: "First", priority: 0 });
    expect(await serveOffer(testShop, "999")).toEqual({ offerId: null });
  });

  it("rejects an app proxy request with a bad signature", async () => {
    const { loader } = await import("../app/routes/apps.bowlful.offer");
    const request = new Request(
      `https://example.com/apps/bowlful/offer?shop=${testShop}&product_id=10&signature=bad`,
    );
    const response = await loader(loaderArgs(request)).catch(
      (error: unknown) => error,
    );
    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(401);
  });

  it("serves a signed app proxy request", async () => {
    const shop = await ensureShopRecord(testShop);
    const winner = await seedOffer(shop.id, { name: "First", priority: 0 });
    const { loader } = await import("../app/routes/apps.bowlful.offer");
    const response = await loader(
      loaderArgs(
        proxyRequest("/apps/bowlful/offer", {
          shop: testShop,
          product_id: "10",
          timestamp: String(Math.floor(Date.now() / 1000)),
        }),
      ),
    );

    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(200);
    expect((response as Response).headers.get("Cache-Control")).toBe(
      "public, max-age=45",
    );
    const body = (await (response as Response).json()) as { offerId: string };
    expect(body.offerId).toBe(winner.id);
  });

  it("rejects a product webhook with an invalid HMAC", async () => {
    const { action } = await import("../app/routes/webhooks.products");
    const response = await action(
      actionArgs(webhookRequest(JSON.stringify({ id: 10 }), "not-a-valid-hmac")),
    ).catch((error: unknown) => error);
    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(401);
  });

  it("marks active offers dirty when a product webhook arrives", async () => {
    const shop = await ensureShopRecord(testShop);
    const active = await seedOffer(shop.id, { name: "Active", priority: 0 });
    const inactive = await seedOffer(shop.id, {
      name: "Inactive",
      priority: 1,
      status: "inactive",
    });

    const { action } = await import("../app/routes/webhooks.products");
    const response = await action(
      actionArgs(webhookRequest(JSON.stringify({ id: 10 }))),
    );
    expect((response as Response).status).toBe(200);

    expect(
      (await db.offer.findUnique({ where: { id: active.id } }))?.membersDirty,
    ).toBe(true);
    expect(
      (await db.offer.findUnique({ where: { id: inactive.id } }))?.membersDirty,
    ).toBe(false);
  });

  it("marks only active offers dirty", async () => {
    const shop = await ensureShopRecord(testShop);
    const inactive = await seedOffer(shop.id, {
      name: "Inactive",
      priority: 0,
      status: "inactive",
    });
    await markActiveOffersDirty(testShop);
    expect(
      (await db.offer.findUnique({ where: { id: inactive.id } }))?.membersDirty,
    ).toBe(false);
  });

  it("refreshes members idempotently and blocks a concurrent refresh", async () => {
    const shop = await ensureShopRecord(testShop);
    const offer = await db.offer.create({
      data: {
        shopId: shop.id,
        name: "Refresh",
        status: "active",
        priority: 0,
        trigger: { mode: "products", productIds: ["10"] },
        recommend: { mode: "products", productIds: ["21"] },
        placements: ["product_page"],
        membersDirty: true,
      },
    });

    let calls = 0;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const admin = {
      graphql: async (_query: string, options?: { variables?: Record<string, unknown> }) => {
        calls += 1;
        if (calls === 1) await gate;
        const ids = (options?.variables?.ids as string[]) ?? [];
        return new Response(
          JSON.stringify({
            data: {
              nodes: ids.map((id) => ({
                id,
                handle: id.endsWith("/10") ? "food" : "treats",
                title: "Product",
                status: "ACTIVE",
                publishedAt: "2026-01-01T00:00:00Z",
              })),
            },
          }),
        );
      },
    };

    const first = refreshOfferMembers(admin, shop.id, offer.id);
    await new Promise((resolve) => setTimeout(resolve, 30));
    const second = await refreshOfferMembers(admin, shop.id, offer.id);
    expect(second).toEqual({ refreshed: false, locked: true });
    let waitingFinished = false;
    const waiting = refreshOfferMembers(admin, shop.id, offer.id, true).then(
      (result) => {
        waitingFinished = true;
        return result;
      },
    );
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(waitingFinished).toBe(false);
    release();
    expect(await first).toEqual({ refreshed: true });
    expect(await waiting).toEqual({ refreshed: true });

    const members = await db.offerMember.findMany({
      where: { offerId: offer.id },
      orderBy: [{ side: "asc" }, { productId: "asc" }],
    });
    expect(members.map((member) => `${member.side}:${member.productId}`)).toEqual([
      "recommend:21",
      "trigger:10",
    ]);

    expect(await refreshOfferMembers(admin, shop.id, offer.id)).toEqual({
      refreshed: true,
    });
    const again = await db.offerMember.findMany({
      where: { offerId: offer.id },
      orderBy: [{ side: "asc" }, { productId: "asc" }],
    });
    expect(again.map((member) => `${member.side}:${member.productId}`)).toEqual([
      "recommend:21",
      "trigger:10",
    ]);
    expect(
      (await db.offer.findUnique({ where: { id: offer.id } }))?.membersDirty,
    ).toBe(false);
  });

  it("does not treat a background 401 as an uninstall", async () => {
    const shop = await ensureShopRecord(testShop);
    const offer = await seedOffer(shop.id, { name: "First", priority: 0 });
    const admin = {
      graphql: async () => {
        throw Object.assign(new Error("Unauthorized"), { status: 401 });
      },
    };

    await expect(
      refreshOfferMembers(admin, shop.id, offer.id),
    ).rejects.toThrow("Unauthorized");

    const after = await db.shop.findUnique({ where: { id: shop.id } });
    expect(after?.uninstalledAt).toBeNull();
    expect(
      (await db.offer.findUnique({ where: { id: offer.id } }))?.membersDirty,
    ).toBe(true);
  });

  it("keeps the shop installed when a background refresh has no session", async () => {
    const shop = await ensureShopRecord(testShop);
    const offer = await seedOffer(shop.id, { name: "First", priority: 0 });
    await refreshOffersInBackground(testShop, shop.id, [offer.id]);
    const after = await db.shop.findUnique({ where: { id: shop.id } });
    expect(after?.uninstalledAt).toBeNull();
  });

  it("counts impressions and add to cart events", async () => {
    const shop = await ensureShopRecord(testShop);
    const offer = await seedOffer(shop.id, { name: "First", priority: 0 });

    expect(
      await recordOfferEvent(testShop, {
        offerId: offer.id,
        type: "impression",
      }),
    ).toEqual({ status: 200 });
    expect(
      await recordOfferEvent(testShop, {
        offerId: offer.id,
        type: "add_to_cart",
      }),
    ).toEqual({ status: 200 });

    const stats = await db.offerStatDaily.findMany({
      where: { offerId: offer.id },
    });
    expect(stats).toHaveLength(1);
    expect(stats[0]?.impressions).toBe(1);
    expect(stats[0]?.addToCarts).toBe(1);
    expect(
      (await db.offer.findUnique({ where: { id: offer.id } }))?.firstViewAt,
    ).not.toBeNull();
  });

  it("rejects an event for another shop's offer", async () => {
    const shop = await ensureShopRecord(testShop);
    const offer = await seedOffer(shop.id, { name: "First", priority: 0 });
    expect(
      await recordOfferEvent("other-shop.myshopify.com", {
        offerId: offer.id,
        type: "impression",
      }),
    ).toEqual({ status: 404 });
  });
});
