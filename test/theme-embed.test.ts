import { describe, expect, it } from "vitest";
import {
  isActiveOffersEmbed,
  themeBlockStatus,
} from "../app/offers/model/theme-embed";
import { themeBlockUrls } from "../app/offers/model/offer-form";

describe("published theme app embed status", () => {
  it("recognizes the active offers embed", () => {
    expect(
      isActiveOffersEmbed({
        handle: "offers-embed",
        target: "body",
        status: "active",
      }),
    ).toBe(true);
  });

  it("does not treat non-active or unrelated embeds as active", () => {
    expect(
      isActiveOffersEmbed({
        handle: "offers-embed",
        target: "body",
        status: "available",
      }),
    ).toBe(false);
    expect(
      isActiveOffersEmbed({
        handle: "offers-embed",
        target: "body",
        status: "unavailable",
      }),
    ).toBe(false);
    expect(
      isActiveOffersEmbed({
        handle: "other-embed",
        target: "body",
        status: "active",
      }),
    ).toBe(false);
    expect(isActiveOffersEmbed({ target: "body" })).toBe(false);
  });
});

describe("published theme app block status", () => {
  function extensions(targets: string[], status = "active") {
    return [
      {
        type: "theme_app_extension",
        activations: [
          {
            handle: "offers",
            target: "section",
            status,
            activations: targets.map((target) => ({ target, themeId: "1" })),
          },
          {
            handle: "offers-embed",
            target: "body",
            status: "active",
            activations: [{ target: "template--cart/main/embed" }],
          },
        ],
      },
    ];
  }

  it("detects product and cart templates independently", () => {
    expect(
      themeBlockStatus(extensions(["template--product.custom/main/block"])),
    ).toEqual({ product_page: true, cart_page: false });
    expect(themeBlockStatus(extensions(["template--cart/apps/block"]))).toEqual(
      { product_page: false, cart_page: true },
    );
    expect(
      themeBlockStatus(
        extensions(["template--product/main/a", "template--cart/apps/b"]),
      ),
    ).toEqual({ product_page: true, cart_page: true });
  });

  it("ignores inactive blocks and other templates", () => {
    expect(
      themeBlockStatus(extensions(["template--product/main/a"], "available")),
    ).toEqual({ product_page: false, cart_page: false });
    expect(
      themeBlockStatus(extensions(["template--index/apps/a", "theme"])),
    ).toEqual({ product_page: false, cart_page: false });
  });

  it("links each placement to its own template", () => {
    const urls = themeBlockUrls("shop.myshopify.com", "key");
    const product = new URL(urls.product_page.add);
    const cart = new URL(urls.cart_page.add);
    expect(product.searchParams.get("template")).toBe("product");
    expect(cart.searchParams.get("template")).toBe("cart");
    expect(cart.searchParams.get("addAppBlockId")).toBe("key/offers");
    expect(new URL(urls.cart_page.edit).searchParams.has("addAppBlockId")).toBe(
      false,
    );
  });
});
