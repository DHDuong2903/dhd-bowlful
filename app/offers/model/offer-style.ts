export const STYLE_FIELDS = ["backgroundColor", "buttonBackground"] as const;

export type StyleField = (typeof STYLE_FIELDS)[number];

export type OfferStyle = Partial<Record<StyleField, string>>;

// Defaults shown on the toolbar swatches when a field is empty.
// They are not stored; empty still means the CSS fallback on the storefront.
export const STYLE_DEFAULTS: Record<StyleField, string> = {
  backgroundColor: "#ffffff",
  buttonBackground: "#ffffff",
};

export const TEXT_DEFAULT_COLOR = "#303030";

// s-color-picker / hex input emit 6-digit (#RRGGBB) or 8-digit (#RRGGBBAA) hex.
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export function normalizeHex(value: string): string | undefined {
  const trimmed = value.trim();
  return HEX.test(trimmed) ? trimmed.toLowerCase() : undefined;
}

// CSS custom properties consumed by the storefront block and the admin preview.
export const STYLE_VARS: Record<StyleField, string> = {
  backgroundColor: "--bf-bg",
  buttonBackground: "--bf-btn-bg",
};

/**
 * Keep only valid hex values. One malformed field is dropped on its own instead
 * of discarding the whole object, and an empty value clears back to the default.
 * No raw strings reach the storefront, so there is no injection surface.
 */
export function parseOfferStyle(value: unknown): OfferStyle {
  const out: OfferStyle = {};
  if (!value || typeof value !== "object") return out;
  const record = value as Record<string, unknown>;
  for (const field of STYLE_FIELDS) {
    const raw = record[field];
    if (typeof raw !== "string") continue;
    const hex = normalizeHex(raw);
    if (hex) out[field] = hex;
  }
  return out;
}

/** Map a style object to inline CSS custom properties. */
export function styleVars(style: OfferStyle): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const field of STYLE_FIELDS) {
    const value = style[field];
    if (value) vars[STYLE_VARS[field]] = value;
  }
  return vars;
}
