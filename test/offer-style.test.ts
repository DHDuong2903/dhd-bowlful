import { describe, expect, it } from "vitest";
import {
  parseOfferStyle,
  styleVars,
} from "../app/offers/model/offer-style";

describe("parseOfferStyle", () => {
  it("keeps valid hex values and lowercases them", () => {
    expect(
      parseOfferStyle({
        backgroundColor: "#FFFFFF",
        buttonBackground: "#1a2b3c",
      }),
    ).toEqual({
      backgroundColor: "#ffffff",
      buttonBackground: "#1a2b3c",
    });
  });

  it("drops invalid fields individually without discarding the rest", () => {
    expect(
      parseOfferStyle({
        backgroundColor: "#123456",
        buttonBackground: "javascript:alert(1)",
        textColor: "#111111",
        cardBackground: "red",
        buttonTextColor: "",
      }),
    ).toEqual({ backgroundColor: "#123456" });
  });

  it("ignores unknown keys and non-object input", () => {
    expect(parseOfferStyle({ foo: "#123456" })).toEqual({});
    expect(parseOfferStyle(null)).toEqual({});
    expect(parseOfferStyle("#123456")).toEqual({});
  });
});

describe("styleVars", () => {
  it("maps style fields to CSS custom properties", () => {
    expect(
      styleVars({ backgroundColor: "#111111", buttonBackground: "#222222" }),
    ).toEqual({ "--bf-bg": "#111111", "--bf-btn-bg": "#222222" });
  });

  it("omits empty fields", () => {
    expect(styleVars({})).toEqual({});
  });
});
