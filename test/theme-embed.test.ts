import { describe, expect, it } from "vitest";
import { isActiveOffersEmbed } from "../app/offers/model/theme-embed";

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
