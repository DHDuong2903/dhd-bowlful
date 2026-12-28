import { parseSelector, selectorSchema, type Selector } from "./selector";
import {
  normalizeDiscountValue,
  parseDiscountType,
} from "./offer-discount";
import type { OfferStyle } from "./offer-style";
import { BUTTON_MAX_LENGTH, type TitleRun } from "./title-runs";

export type OfferInput = {
  name: string;
  title: string;
  status: "active" | "inactive";
  trigger: unknown;
  recommend: unknown;
  orderMode: "auto" | "manual";
  order: string[];
  excludedIds: string[];
  limit: number;
  skipInCart: boolean;
  placements: string[];
  discountType?: "none" | "percent" | "amount";
  discountValue?: string;
  style?: OfferStyle;
  titleRich?: TitleRun[];
  buttonText?: string;
  buttonRich?: TitleRun[];
};

export type OfferFormErrors = Record<string, string>;

const REQUIRED_FIELD_ERROR = "This field is required.";

export function emptyConditions(): Selector {
  return {
    mode: "conditions",
    match: "all",
    groups: [],
    exceptMode: "products",
    exceptProductIds: [],
    exceptCollectionIds: [],
  };
}

export function validateOfferInput(input: OfferInput): OfferFormErrors {
  const errors: OfferFormErrors = {};
  const name = input.name.trim();
  const title = input.title.trim();

  if (!name) errors.name = REQUIRED_FIELD_ERROR;
  else if (name.length > 60)
    errors.name = "Offer name must be 60 characters or fewer.";

  if (!title) errors.title = REQUIRED_FIELD_ERROR;
  else if (title.length > 60)
    errors.title = "Title must be 60 characters or fewer.";

  const buttonText = (input.buttonText ?? "Add").trim();
  if (!buttonText) errors.buttonText = REQUIRED_FIELD_ERROR;
  else if (buttonText.length > BUTTON_MAX_LENGTH)
    errors.buttonText = `Button text must be ${BUTTON_MAX_LENGTH} characters or fewer.`;

  validateSelector(input.trigger, "trigger", errors);
  validateSelector(input.recommend, "recommend", errors);

  if (Number.isNaN(input.limit)) {
    errors.limit = REQUIRED_FIELD_ERROR;
  } else if (
    !Number.isInteger(input.limit) ||
    input.limit < 1 ||
    input.limit > 8
  ) {
    errors.limit = "Show up to must be between 1 and 8.";
  }

  if (input.orderMode === "manual" && input.order.length > 50) {
    errors.order = "You can order the first 50 products.";
  }

  if (input.orderMode !== "auto" && input.orderMode !== "manual") {
    errors.orderMode = "Choose how recommendations are ordered.";
  }

  const discountType = parseDiscountType(input.discountType);
  if (discountType !== "none") {
    const value = normalizeDiscountValue(discountType, input.discountValue);
    if (!value) {
      errors.discountValue =
        discountType === "percent"
          ? "Enter a percentage from 1 to 100."
          : "Enter an amount greater than 0.";
    }
  }

  return errors;
}

function validateSelector(
  value: unknown,
  field: "trigger" | "recommend",
  errors: OfferFormErrors,
) {
  if (isRecord(value) && value.mode === "conditions") {
    const groups = readConditionGroups(value.groups, value.rules);
    if (groups.length === 0) errors[field] = REQUIRED_FIELD_ERROR;
    validateConditionGroups(groups, `${field}.groups`, errors);
  }

  const parsed = selectorSchema.safeParse(value);
  if (!parsed.success) {
    const limitIssue = parsed.error.issues.find(
      (issue) =>
        issue.code === "too_big" &&
        issue.path[0] === "groups" &&
        issue.path.length <= 3,
    );
    if (limitIssue) {
      errors[field] = "Choose up to 10 values.";
      return;
    }

    let hasFieldErrors = false;
    for (const issue of parsed.error.issues) {
      const [section, index, property, valueIndex] = issue.path;
      if (
        section === "rules" &&
        typeof index === "number" &&
        property === "value"
      ) {
        errors[`${field}.${section}.${index}.value`] =
          issue.code === "too_big"
            ? "Use 100 characters or fewer."
            : REQUIRED_FIELD_ERROR;
        hasFieldErrors = true;
      } else if (section === "groups" && typeof index === "number") {
        const groupField = getGroupField(value, "groups", index);
        const key = `${field}.${section}.${groupField ?? index}`;
        errors[key] =
          property === "values" &&
          valueIndex !== undefined &&
          issue.code === "too_big"
            ? "Use 100 characters or fewer."
            : issue.code === "too_big"
              ? "Choose up to 10 values."
              : REQUIRED_FIELD_ERROR;
        hasFieldErrors = true;
      }
    }

    if (!hasFieldErrors) {
      errors[field] = REQUIRED_FIELD_ERROR;
    }
    return;
  }

  if (parsed.data.mode === "products" && parsed.data.productIds.length === 0) {
    errors[field] = REQUIRED_FIELD_ERROR;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readConditionGroups(
  groups: unknown,
  rules: unknown,
): { field: string; values: unknown[] }[] {
  if (Array.isArray(groups)) {
    return groups.filter(isRecord).map((group) => ({
      field: typeof group.field === "string" ? group.field : "",
      values: Array.isArray(group.values) ? group.values : [],
    }));
  }
  if (Array.isArray(rules)) {
    return rules.filter(isRecord).map((rule) => ({
      field: typeof rule.field === "string" ? rule.field : "",
      values: [rule.value],
    }));
  }
  return [];
}

function validateConditionGroups(
  groups: { field: string; values: unknown[] }[],
  prefix: string,
  errors: OfferFormErrors,
) {
  let totalValues = 0;
  for (const group of groups) {
    totalValues += group.values.length;
    const key = `${prefix}.${group.field}`;
    if (group.values.length === 0) {
      errors[key] = REQUIRED_FIELD_ERROR;
      continue;
    }
    for (const value of group.values) {
      if (typeof value !== "string" || !value.trim()) {
        errors[key] = REQUIRED_FIELD_ERROR;
      } else if (value.trim().length > 100) {
        errors[key] = "Use 100 characters or fewer.";
      }
    }
  }
  if (totalValues > 10)
    errors[prefix.split(".")[0] ?? prefix] = "Choose up to 10 values.";
}

function getGroupField(value: unknown, section: "groups", index: number) {
  if (!isRecord(value)) return null;
  const groups = Array.isArray(value[section]) ? value[section] : [];
  const group = groups[index];
  return isRecord(group) && typeof group.field === "string"
    ? group.field
    : null;
}

export function selectorSummary(value: unknown): string {
  try {
    const selector = parseSelector(value);
    if (selector.mode === "products") {
      return selector.productIds.length === 1
        ? "1 product"
        : `${selector.productIds.length} products`;
    }
    if (selector.mode === "collection") {
      return selector.collectionIds.length === 1
        ? "1 collection"
        : `${selector.collectionIds.length} collections`;
    }
    const first = selector.groups[0]?.values[0];
    return first ? first : "Products that match";
  } catch {
    return "Products that match";
  }
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= items.length ||
    to >= items.length
  ) {
    return items;
  }
  const next = items.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
}

export function prioritiesFromOrder(ids: string[]) {
  return ids.map((id, priority) => ({ id, priority }));
}

export type Placement = "product_page" | "cart_page" | "cart_drawer";

const PLACEMENTS: Placement[] = ["product_page", "cart_page", "cart_drawer"];

export function parsePlacements(value: unknown): string[] {
  if (!Array.isArray(value)) return ["product_page"];
  return PLACEMENTS.filter((placement) => value.includes(placement));
}

export function togglePlacement(
  placements: string[],
  key: Placement,
  on: boolean,
): string[] {
  const current = new Set(parsePlacements(placements));
  if (on) current.add(key);
  else current.delete(key);
  return PLACEMENTS.filter((placement) => current.has(placement));
}

export function themeBlockUrls(shop: string, apiKey: string) {
  const base = `https://${shop}/admin/themes/current/editor`;
  const urls = (template: "product" | "cart") => {
    const add = new URLSearchParams({
      template,
      addAppBlockId: `${apiKey}/offers`,
      target: template === "product" ? "mainSection" : "newAppsSection",
    });
    const edit = new URLSearchParams({ template });
    return {
      add: `${base}?${add.toString()}`,
      edit: `${base}?${edit.toString()}`,
    };
  };
  return {
    product_page: urls("product"),
    cart_page: urls("cart"),
  };
}

export function themeEditorUrl(shop: string, apiKey: string) {
  const params = new URLSearchParams({
    context: "apps",
    template: "product",
    activateAppId: `${apiKey}/offers-embed`,
  });
  return `https://${shop}/admin/themes/current/editor?${params.toString()}`;
}

export const APP_ERROR =
  "Something went wrong on our side. Your store isn't affected. Try again or contact support.";

export const PRODUCT_ERROR = "We couldn't load your products. Try again.";
export const VARIANT_ERROR = "Couldn't load variant options.";

export function offerErrorMessage(kind: "app" | "products" | "unknown") {
  if (kind === "products") return PRODUCT_ERROR;
  return APP_ERROR;
}
