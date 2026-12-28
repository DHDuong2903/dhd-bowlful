import { z } from "zod";
import type { SearchMatch } from "./search-query";

export type ConditionField =
  "tag" | "product_type" | "vendor" | "title" | "collection";

export type ConditionGroup = {
  field: ConditionField;
  values: string[];
};

export type ExcludeMode = "products" | "collection";

export type Selector =
  | {
      mode: "products";
      productIds: string[];
      selectedVariants?: Record<string, string[]>;
    }
  | { mode: "collection"; collectionIds: string[] }
  | {
      mode: "conditions";
      match: SearchMatch;
      groups: ConditionGroup[];
      exceptMode: ExcludeMode;
      exceptProductIds: string[];
      exceptCollectionIds: string[];
    };

const conditionFieldSchema = z.enum([
  "tag",
  "product_type",
  "vendor",
  "title",
  "collection",
]);

const productSelectorSchema = z.object({
  mode: z.literal("products"),
  productIds: z.array(z.string()).max(50),
  selectedVariants: z.record(z.string(), z.array(z.string())).optional(),
});

const collectionSelectorSchema = z.object({
  mode: z.literal("collection"),
  collectionIds: z.array(z.string().trim().min(1)).min(1).max(50),
});

const singleCollectionSelectorSchema = z.object({
  mode: z.literal("collection"),
  collectionId: z.string().trim().min(1),
});

const ruleSchema = z
  .object({
    field: conditionFieldSchema,
    op: z.enum(["is", "has_word"]),
    value: z.string().trim().min(1).max(100),
  })
  .superRefine((rule, context) => {
    if (rule.field === "title" && rule.op !== "has_word") {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["op"],
        message: "Title conditions must match a word.",
      });
    }
    if (rule.field !== "title" && rule.op !== "is") {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["op"],
        message: "Only title conditions can match a word.",
      });
    }
  });

const legacyConditionsSchema = z.object({
  mode: z.literal("conditions"),
  match: z.enum(["all", "any"]),
  rules: z.array(ruleSchema).min(1).max(10),
  exceptRules: z.array(ruleSchema).max(10),
});

const conditionGroupSchema = z.object({
  field: conditionFieldSchema,
  values: z.array(z.string().trim().min(1).max(100)).min(1).max(10),
});

const groupedExceptFieldsSchema = z.object({
  exceptMode: z.enum(["products", "collection"]).optional(),
  exceptProductIds: z.array(z.string()).max(50).optional(),
  exceptCollectionIds: z.array(z.string().trim().min(1)).max(50).optional(),
});

const groupedConditionsSchema = z
  .object({
    mode: z.literal("conditions"),
    match: z.enum(["all", "any"]),
    groups: z.array(conditionGroupSchema).min(1).max(5),
  })
  .extend(groupedExceptFieldsSchema.shape)
  .superRefine((selector, context) => {
    const mainValueCount = selector.groups.reduce(
      (count, group) => count + group.values.length,
      0,
    );
    if (mainValueCount > 10) {
      context.addIssue({
        code: z.ZodIssueCode.too_big,
        maximum: 10,
        inclusive: true,
        origin: "array",
        path: ["groups"],
        message: "Choose up to 10 values.",
      });
    }
  });

export const selectorSchema = z
  .union([
    productSelectorSchema,
    collectionSelectorSchema,
    singleCollectionSelectorSchema,
    groupedConditionsSchema,
    legacyConditionsSchema,
  ])
  .transform((selector): Selector => {
    if (selector.mode === "collection" && "collectionId" in selector) {
      return { mode: "collection", collectionIds: [selector.collectionId] };
    }
    if (selector.mode === "conditions" && "rules" in selector) {
      return {
        mode: "conditions",
        match: selector.match,
        groups: mergeGroups(
          selector.rules.map((rule) => ({
            field: rule.field,
            values: [rule.value],
          })),
        ),
        exceptMode: "products",
        exceptProductIds: [],
        exceptCollectionIds: [],
      };
    }
    if (selector.mode === "conditions") {
      return {
        mode: "conditions",
        match: selector.match,
        groups: mergeGroups(selector.groups),
        exceptMode: selector.exceptMode ?? "products",
        exceptProductIds: selector.exceptProductIds ?? [],
        exceptCollectionIds: selector.exceptCollectionIds ?? [],
      };
    }
    return selector;
  });

function mergeGroups(groups: ConditionGroup[]): ConditionGroup[] {
  const merged = new Map<ConditionField, string[]>();
  for (const group of groups) {
    const values = merged.get(group.field) ?? [];
    for (const value of group.values) {
      if (!values.includes(value)) values.push(value);
    }
    merged.set(group.field, values);
  }
  return [...merged].map(([field, values]) => ({ field, values }));
}

export function parseSelector(value: unknown): Selector {
  return selectorSchema.parse(value);
}
