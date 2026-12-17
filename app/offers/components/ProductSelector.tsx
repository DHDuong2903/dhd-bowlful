import { useCallback, useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";
import type {
  ConditionField,
  ConditionGroup,
  Selector,
} from "../model/selector";
import type { SelectorSuggestions } from "../engine/selector-engine";
import { ClosedTable, SortableProductTable } from "./SortableList";
import { DefaultThumbnail } from "./DefaultThumbnail";
import { fieldValue, fieldValues } from "./field";

const CONDITION_FIELDS: { field: ConditionField; label: string }[] = [
  { field: "tag", label: "Tag" },
  { field: "vendor", label: "Vendor" },
  { field: "product_type", label: "Product type" },
  { field: "title", label: "Title" },
  { field: "collection", label: "Collection" },
];

type ConditionSection = "groups";

function groupValues(groups: ConditionGroup[], field: ConditionField) {
  return groups
    .filter((group) => group.field === field)
    .flatMap((group) => group.values);
}

function setGroupValues(
  groups: ConditionGroup[],
  field: ConditionField,
  values: string[],
) {
  const updated = new Map<ConditionField, string[]>();
  for (const group of groups) {
    const current = updated.get(group.field) ?? [];
    for (const value of group.values) {
      if (!current.includes(value)) current.push(value);
    }
    updated.set(group.field, current);
  }
  updated.set(field, [...new Set(values)]);
  return CONDITION_FIELDS.flatMap(({ field: currentField }) =>
    updated.has(currentField)
      ? [{ field: currentField, values: updated.get(currentField) ?? [] }]
      : [],
  );
}

function setGroupSelected(
  groups: ConditionGroup[],
  field: ConditionField,
  selected: boolean,
) {
  const values = groupValues(groups, field);
  const next = groups.filter((group) => group.field !== field);
  return selected ? setGroupValues(next, field, values) : next;
}

function conditionOptions(
  field: ConditionField,
  suggestions: SelectorSuggestions | null,
): { value: string; label: string }[] {
  if (field === "tag") {
    return (suggestions?.tags ?? []).map((value) => ({ value, label: value }));
  }
  if (field === "vendor") {
    return (suggestions?.vendors ?? []).map((value) => ({
      value,
      label: value,
    }));
  }
  if (field === "product_type") {
    return (suggestions?.productTypes ?? []).map((value) => ({
      value,
      label: value,
    }));
  }
  if (field === "collection") {
    return (suggestions?.collections ?? []).map((collection) => ({
      value: collection.id,
      label: collection.title,
    }));
  }
  return [];
}

function InlineValidationMessage({ message }: { message: string }) {
  return (
    <s-stack direction="inline" gap="small-200" alignItems="center">
      <s-icon type="alert-circle" tone="critical" size="small" />
      <s-text tone="critical" fontSize="small">
        {message}
      </s-text>
    </s-stack>
  );
}

function ConditionGroupEditor({
  idPrefix,
  section,
  field,
  groups,
  suggestions,
  maxValues,
  error,
  onChange,
}: {
  idPrefix: string;
  section: ConditionSection;
  field: ConditionField;
  groups: ConditionGroup[];
  suggestions: SelectorSuggestions | null;
  maxValues: number;
  error?: string;
  onChange: (values: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const titleFieldRef = useRef<HTMLElementTagNameMap["s-text-field"] | null>(
    null,
  );
  const searchFieldRef = useRef<HTMLElementTagNameMap["s-text-field"] | null>(
    null,
  );
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const selectedValues = groupValues(groups, field);
  const options = conditionOptions(field, suggestions);
  const dropdownId = `${idPrefix}-${section}-${field}-dropdown`;
  const visibleOptions = options.filter((option) =>
    option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  const valueLabel = (value: string) =>
    options.find((option) => option.value === value)?.label ?? value;

  const addTitleValue = useCallback(
    (event: KeyboardEvent) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      const value = titleInput.trim();
      if (
        !value ||
        selectedValues.includes(value) ||
        selectedValues.length >= maxValues
      ) {
        return;
      }
      onChange([...selectedValues, value]);
      setTitleInput("");
    },
    [titleInput, selectedValues, maxValues, onChange],
  );

  useEffect(() => {
    const fieldElement = titleFieldRef.current;
    if (field !== "title" || !fieldElement) return;
    const handleKeyDown = (event: Event) => {
      if (!(event instanceof KeyboardEvent)) return;
      addTitleValue(event);
    };
    fieldElement.addEventListener("keydown", handleKeyDown);
    return () => fieldElement.removeEventListener("keydown", handleKeyDown);
  }, [field, addTitleValue]);

  useEffect(() => {
    const fieldElement = searchFieldRef.current;
    if (field === "title" || !fieldElement) return;
    const openOnClick = () => setIsDropdownOpen(true);
    fieldElement.addEventListener("click", openOnClick);
    return () => fieldElement.removeEventListener("click", openOnClick);
  }, [field]);

  useEffect(() => {
    if (!isDropdownOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        !searchContainerRef.current?.contains(target)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [isDropdownOpen]);

  return (
    <s-stack direction="block" gap="small">
      {field === "title" ? (
        <s-text-field
          ref={titleFieldRef}
          id={`${idPrefix}-${section}-${field}-input`}
          label="Title"
          labelAccessibilityVisibility="exclusive"
          placeholder="Type a word and press Enter"
          value={titleInput}
          maxLength={100}
          onInput={(event) => setTitleInput(fieldValue(event))}
        />
      ) : (
        <div ref={searchContainerRef} style={{ position: "relative" }}>
          <s-text-field
            ref={searchFieldRef}
            id={`${idPrefix}-${section}-${field}-input`}
            label="Search values"
            labelAccessibilityVisibility="exclusive"
            placeholder="Search"
            value={query}
            aria-expanded={isDropdownOpen}
            aria-controls={dropdownId}
            onFocus={() => setIsDropdownOpen(true)}
            onInput={(event) => {
              setQuery(fieldValue(event));
              setIsDropdownOpen(true);
            }}
          />
          {isDropdownOpen ? (
            <div
              id={dropdownId}
              role="group"
              aria-label="Available values"
              style={{
                position: "absolute",
                insetInline: 0,
                top: "calc(100% + 4px)",
                zIndex: 1,
                maxHeight: "320px",
                overflowY: "auto",
                padding: "8px",
                background: "var(--p-color-bg-surface, #fff)",
                border: "1px solid var(--p-color-border, #8c9196)",
                borderRadius: "var(--p-border-radius-200, 8px)",
                boxShadow:
                  "var(--p-shadow-300, 0 4px 12px rgba(0, 0, 0, 0.15))",
              }}
            >
              {visibleOptions.length > 0 ? (
                <s-stack direction="block" gap="small-200">
                  {visibleOptions.map((option) => {
                    const checked = selectedValues.includes(option.value);
                    const atLimit =
                      selectedValues.length >= maxValues && !checked;
                    return (
                      <s-checkbox
                        key={option.value}
                        label={option.label}
                        checked={checked}
                        disabled={atLimit}
                        onChange={(event) => {
                          const nextValues = event.currentTarget.checked
                            ? [...selectedValues, option.value]
                            : selectedValues.filter(
                                (value) => value !== option.value,
                              );
                          onChange(nextValues);
                        }}
                      />
                    );
                  })}
                </s-stack>
              ) : (
                <s-text>No matching values found.</s-text>
              )}
            </div>
          ) : null}
        </div>
      )}
      {selectedValues.length > 0 ? (
        <s-stack direction="inline" gap="small">
          {selectedValues.map((value) => (
            <s-chip
              key={value}
              removable
              accessibilityLabel={`Remove ${valueLabel(value)}`}
              onRemove={() =>
                onChange(
                  selectedValues.filter((selected) => selected !== value),
                )
              }
            >
              {valueLabel(value)}
            </s-chip>
          ))}
        </s-stack>
      ) : null}
      {error ? <InlineValidationMessage message={error} /> : null}
    </s-stack>
  );
}

type PickedProduct = {
  id: string;
  title: string;
  image: string | null;
  imageAlt: string;
  variantCount: number;
};

type PickedCollection = {
  id: string;
  title: string;
  image: string | null;
  productCount: number;
};

type ShopifyPicker = {
  resourcePicker: (options: Record<string, unknown>) => Promise<
    | Array<{
        id: string;
        title?: string;
        handle?: string;
        images?: { originalSrc?: string; altText?: string }[];
        image?: { originalSrc?: string; altText?: string };
        productsCount?: number;
        variants?: { id: string }[];
      }>
    | undefined
  >;
};

function numericId(id: string) {
  return id.split("/").pop() ?? id;
}

export function ProductSelector({
  label,
  idPrefix,
  value,
  onChange,
  suggestions,
  recommend = false,
  onCount,
  error,
  errors,
}: {
  label: string;
  idPrefix: "trigger" | "recommend";
  value: Selector;
  onChange: (value: Selector) => void;
  suggestions: SelectorSuggestions | null;
  recommend?: boolean;
  onRemoveProduct?: (id: string) => void;
  onCount?: (count: number) => void;
  error?: string;
  errors: Record<string, string>;
}) {
  const preview = useFetcher<{
    count?: number;
    products?: { id: string; title: string; handle: string }[];
    error?: string;
    selectorKey?: string;
  }>();
  const details = useFetcher<{
    products?: {
      id: string;
      title: string;
      image: string | null;
      imageAlt: string;
      variantCount: number;
    }[];
  }>();
  const [picked, setPicked] = useState<PickedProduct[]>([]);
  const [pickedCollections, setPickedCollections] = useState<
    PickedCollection[]
  >([]);
  const [pickedExceptProducts, setPickedExceptProducts] = useState<
    PickedProduct[]
  >([]);
  const [pickedExceptCollections, setPickedExceptCollections] = useState<
    PickedCollection[]
  >([]);

  const selectorKey = JSON.stringify(value);
  const submitPreview = preview.submit;

  useEffect(() => {
    const selector = JSON.parse(selectorKey) as Selector;
    if (
      selector.mode === "conditions" &&
      (selector.groups.length === 0 ||
        selector.groups.some((group) => group.values.length === 0))
    ) {
      return;
    }
    if (selector.mode === "products" && selector.productIds.length === 0)
      return;
    if (selector.mode === "collection" && selector.collectionIds.length === 0)
      return;
    const timer = window.setTimeout(() => {
      submitPreview(
        { intent: "preview", selector: selectorKey },
        { method: "post" },
      );
    }, 400);
    return () => window.clearTimeout(timer);
  }, [selectorKey, submitPreview]);

  useEffect(() => {
    if (
      preview.data?.selectorKey === selectorKey &&
      typeof preview.data.count === "number"
    ) {
      onCount?.(preview.data.count);
    }
  }, [preview.data?.count, preview.data?.selectorKey, selectorKey, onCount]);

  const productIdsKey = JSON.stringify([
    ...new Set([
      ...(value.mode === "products" ? value.productIds : []),
      ...(value.mode === "conditions" ? value.exceptProductIds : []),
    ]),
  ]);
  const submitDetails = details.submit;

  useEffect(() => {
    const ids = JSON.parse(productIdsKey) as string[];
    if (ids.length === 0) return;
    submitDetails(
      { intent: "details", ids: productIdsKey },
      { method: "post" },
    );
  }, [productIdsKey, submitDetails]);

  async function pickProducts() {
    const shopify = (window as unknown as { shopify: ShopifyPicker }).shopify;
    const selected = await shopify.resourcePicker({
      type: "product",
      action: "select",
      multiple: true,
      filter: { variants: true, draft: false, archived: false, hidden: false },
      selectionIds:
        value.mode === "products"
          ? value.productIds.map((id) => ({
              id: `gid://shopify/Product/${id}`,
              variants: (value.selectedVariants?.[id] ?? []).map(
                (variantId) => ({
                  id: `gid://shopify/ProductVariant/${variantId}`,
                }),
              ),
            }))
          : [],
    });
    if (!selected) return;
    const next = selected.map((product) => ({
      id: numericId(product.id),
      title: product.title ?? product.handle ?? product.id,
      image: product.images?.[0]?.originalSrc ?? null,
      imageAlt: product.images?.[0]?.altText ?? product.title ?? "",
      variantCount: product.variants?.length ?? 0,
    }));
    setPicked(next);
    onChange({
      mode: "products",
      productIds: next.map((product) => product.id),
      selectedVariants: Object.fromEntries(
        next.map((product) => [
          product.id,
          (
            selected.find((item) => numericId(item.id) === product.id)
              ?.variants ?? []
          ).map((variant) => numericId(variant.id)),
        ]),
      ),
    });
  }

  async function pickCollections() {
    const shopify = (window as unknown as { shopify: ShopifyPicker }).shopify;
    const selected = await shopify.resourcePicker({
      type: "collection",
      action: "select",
      multiple: true,
      selectionIds:
        value.mode === "collection"
          ? value.collectionIds.map((id) => ({
              id: `gid://shopify/Collection/${numericId(id)}`,
            }))
          : [],
    });
    if (!selected) return;
    const next = selected.map((collection) => ({
      id: numericId(collection.id),
      title: collection.title ?? collection.handle ?? collection.id,
      image:
        collection.image?.originalSrc ??
        collection.images?.[0]?.originalSrc ??
        null,
      productCount: collection.productsCount ?? 0,
    }));
    setPickedCollections(next);
    onChange({
      mode: "collection",
      collectionIds: next.map((collection) => collection.id),
    });
  }

  async function pickExceptProducts() {
    if (value.mode !== "conditions") return;
    const shopify = (window as unknown as { shopify: ShopifyPicker }).shopify;
    const selected = await shopify.resourcePicker({
      type: "product",
      action: "select",
      multiple: true,
      filter: { draft: false, archived: false, hidden: false },
      selectionIds: value.exceptProductIds.map((id) => ({
        id: `gid://shopify/Product/${id}`,
      })),
    });
    if (!selected) return;
    const next = selected.map((product) => ({
      id: numericId(product.id),
      title: product.title ?? product.handle ?? product.id,
      image: product.images?.[0]?.originalSrc ?? null,
      imageAlt: product.images?.[0]?.altText ?? product.title ?? "",
      variantCount: product.variants?.length ?? 0,
    }));
    setPickedExceptProducts(next);
    onChange({
      ...value,
      exceptProductIds: next.map((product) => product.id),
    });
  }

  async function pickExceptCollections() {
    if (value.mode !== "conditions") return;
    const shopify = (window as unknown as { shopify: ShopifyPicker }).shopify;
    const selected = await shopify.resourcePicker({
      type: "collection",
      action: "select",
      multiple: true,
      selectionIds: value.exceptCollectionIds.map((id) => ({
        id: `gid://shopify/Collection/${numericId(id)}`,
      })),
    });
    if (!selected) return;
    const next = selected.map((collection) => ({
      id: numericId(collection.id),
      title: collection.title ?? collection.handle ?? collection.id,
      image:
        collection.image?.originalSrc ??
        collection.images?.[0]?.originalSrc ??
        null,
      productCount: collection.productsCount ?? 0,
    }));
    setPickedExceptCollections(next);
    onChange({
      ...value,
      exceptCollectionIds: next.map((collection) => collection.id),
    });
  }

  const conditions = value.mode === "conditions" ? value : null;

  function updateGroups(
    section: ConditionSection,
    field: ConditionField,
    values: string[],
  ) {
    if (!conditions) return;
    onChange({
      ...conditions,
      [section]: setGroupValues(conditions[section], field, values),
    });
  }

  function toggleGroup(
    section: ConditionSection,
    field: ConditionField,
    selected: boolean,
  ) {
    if (!conditions) return;
    onChange({
      ...conditions,
      groups: setGroupSelected(conditions[section], field, selected),
    });
  }

  const count = preview.data?.count;

  return (
    <s-stack direction="block" gap="small">
      <s-choice-list
        id={`${idPrefix}-mode`}
        label={label}
        labelAccessibilityVisibility="exclusive"
        name={`${label}-mode`}
        values={[value.mode]}
        onChange={(event) => {
          const mode = fieldValues(event)[0];
          if (mode === "products")
            onChange({ mode: "products", productIds: [] });
          if (mode === "collection")
            onChange({ mode: "collection", collectionIds: [] });
          if (mode === "conditions") {
            onChange({
              mode: "conditions",
              match: "all",
              groups: [],
              exceptMode: "products",
              exceptProductIds: [],
              exceptCollectionIds: [],
            });
          }
        }}
      >
        <s-choice value="products">Specific products</s-choice>
        <s-choice value="collection">Collections</s-choice>
        <s-choice value="conditions">Products that match</s-choice>
      </s-choice-list>

      {value.mode === "products" ? (
        <s-stack direction="block" gap="small">
          <s-button
            id={`${idPrefix}-select-products`}
            variant="primary"
            onClick={pickProducts}
          >
            Select products
          </s-button>
          {value.productIds.length > 0 ? (
            <SortableProductTable
              items={value.productIds.map((id) => {
                const local = picked.find((product) => product.id === id);
                const detail = details.data?.products?.find(
                  (product) => product.id === id,
                );
                const selectedCount = value.selectedVariants?.[id]?.length;
                const total = detail?.variantCount || local?.variantCount || 0;
                return {
                  id,
                  title: local?.title ?? detail?.title ?? id,
                  image: local?.image ?? detail?.image ?? null,
                  imageAlt: local?.imageAlt ?? detail?.imageAlt ?? "",
                  variantCount:
                    selectedCount && selectedCount > 0 ? selectedCount : total,
                  variantTotal: total,
                };
              })}
              onChange={(items) => {
                setPicked(
                  items.map((item) => ({
                    id: item.id,
                    title: item.title,
                    image: item.image ?? null,
                    imageAlt: item.imageAlt ?? "",
                    variantCount: item.variantCount ?? 0,
                  })),
                );
                onChange({
                  mode: "products",
                  productIds: items.map((item) => item.id),
                  selectedVariants: value.selectedVariants,
                });
              }}
              onRemove={(id) => {
                const productIds = value.productIds.filter(
                  (productId) => productId !== id,
                );
                const selectedVariants = { ...value.selectedVariants };
                delete selectedVariants[id];
                setPicked((current) =>
                  current.filter((product) => product.id !== id),
                );
                onChange({
                  mode: "products",
                  productIds,
                  selectedVariants,
                });
              }}
              reorderable={recommend}
            />
          ) : null}
          {error ? <InlineValidationMessage message={error} /> : null}
        </s-stack>
      ) : null}

      {value.mode === "collection" ? (
        <s-stack direction="block" gap="small">
          <s-button
            id={`${idPrefix}-select-collections`}
            variant="primary"
            onClick={pickCollections}
          >
            Select collections
          </s-button>
          {value.collectionIds.length > 0 ? (
            <ClosedTable>
              <s-table variant="auto">
                <s-table-header-row>
                  <s-table-header listSlot="inline">Image</s-table-header>
                  <s-table-header listSlot="primary">Title</s-table-header>
                  <s-table-header listSlot="secondary">Products</s-table-header>
                  <s-table-header listSlot="inline"> </s-table-header>
                </s-table-header-row>
                <s-table-body>
                  {value.collectionIds.map((id) => {
                    const picked = pickedCollections.find(
                      (collection) => collection.id === id,
                    );
                    const suggested = suggestions?.collections.find(
                      (collection) => collection.id === id,
                    );
                    const title = picked?.title ?? suggested?.title ?? id;
                    const image = picked?.image ?? null;
                    const productCount =
                      picked?.productCount ?? suggested?.productCount ?? 0;

                    return (
                      <s-table-row key={id}>
                        <s-table-cell>
                          {image ? (
                            <s-thumbnail src={image} alt={title} size="small" />
                          ) : (
                            <DefaultThumbnail />
                          )}
                        </s-table-cell>
                        <s-table-cell>
                          <s-text type="strong">{title}</s-text>
                        </s-table-cell>
                        <s-table-cell>
                          {productCount}{" "}
                          {productCount === 1 ? "product" : "products"}
                        </s-table-cell>
                        <s-table-cell>
                          <s-button
                            icon="delete"
                            tone="critical"
                            variant="tertiary"
                            accessibilityLabel={`Remove ${title}`}
                            onClick={() => {
                              const collectionIds = value.collectionIds.filter(
                                (collectionId) => collectionId !== id,
                              );
                              setPickedCollections((current) =>
                                current.filter(
                                  (collection) => collection.id !== id,
                                ),
                              );
                              onChange({ mode: "collection", collectionIds });
                            }}
                          />
                        </s-table-cell>
                      </s-table-row>
                    );
                  })}
                </s-table-body>
              </s-table>
            </ClosedTable>
          ) : null}
          {error ? <InlineValidationMessage message={error} /> : null}
        </s-stack>
      ) : null}

      {conditions ? (
        <s-stack direction="block" gap="small">
          <s-stack direction="inline" gap="small" alignItems="center">
            <s-text>Match</s-text>
            <s-box inlineSize="120px">
              <s-select
                label="Match criteria"
                labelAccessibilityVisibility="exclusive"
                value={conditions.match}
                onChange={(event) =>
                  onChange({
                    ...conditions,
                    match: fieldValue(event) === "any" ? "any" : "all",
                  })
                }
              >
                <s-option value="all">all</s-option>
                <s-option value="any">any</s-option>
              </s-select>
            </s-box>
            <s-text>of these conditions</s-text>
          </s-stack>
          <s-stack direction="block" gap="small">
            {CONDITION_FIELDS.map(({ field, label: fieldLabel }) => {
              const selected = conditions.groups.some(
                (group) => group.field === field,
              );
              const selectedCount = conditions.groups.reduce(
                (count, group) =>
                  count + (group.field === field ? 0 : group.values.length),
                0,
              );
              return (
                <s-stack
                  key={`main-${field}`}
                  direction="block"
                  gap="small-200"
                >
                  <s-checkbox
                    label={fieldLabel}
                    checked={selected}
                    onChange={(event) =>
                      toggleGroup("groups", field, event.currentTarget.checked)
                    }
                  />
                  {selected ? (
                    <ConditionGroupEditor
                      idPrefix={idPrefix}
                      section="groups"
                      field={field}
                      groups={conditions.groups}
                      suggestions={suggestions}
                      maxValues={Math.max(0, 10 - selectedCount)}
                      error={errors[`${idPrefix}.groups.${field}`]}
                      onChange={(values) =>
                        updateGroups("groups", field, values)
                      }
                    />
                  ) : null}
                </s-stack>
              );
            })}
          </s-stack>
          {(errors[idPrefix] ?? error) ? (
            <InlineValidationMessage
              message={errors[idPrefix] ?? error ?? ""}
            />
          ) : null}
          <s-text>Except products that match</s-text>
          <s-choice-list
            id={`${idPrefix}-except-mode`}
            label="Except products that match"
            labelAccessibilityVisibility="exclusive"
            name={`${idPrefix}-except-mode`}
            values={[conditions.exceptMode]}
            onChange={(event) => {
              const mode = fieldValues(event)[0];
              if (mode === "products" || mode === "collection") {
                onChange({ ...conditions, exceptMode: mode });
              }
            }}
          >
            <s-choice value="products">Specific products</s-choice>
            <s-choice value="collection">Collections</s-choice>
          </s-choice-list>
          {conditions.exceptMode === "products" ? (
            <s-stack direction="block" gap="small">
              <s-button
                id={`${idPrefix}-except-select-products`}
                onClick={pickExceptProducts}
              >
                Select products
              </s-button>
              {conditions.exceptProductIds.length > 0 ? (
                <ClosedTable>
                  <s-table variant="auto">
                    <s-table-header-row>
                      <s-table-header listSlot="inline">Image</s-table-header>
                      <s-table-header listSlot="primary">Title</s-table-header>
                      <s-table-header listSlot="inline"> </s-table-header>
                    </s-table-header-row>
                    <s-table-body>
                      {conditions.exceptProductIds.map((id) => {
                        const local = pickedExceptProducts.find(
                          (product) => product.id === id,
                        );
                        const detail = details.data?.products?.find(
                          (product) => product.id === id,
                        );
                        const title = local?.title ?? detail?.title ?? id;
                        const image = local?.image ?? detail?.image ?? null;
                        const imageAlt =
                          local?.imageAlt ?? detail?.imageAlt ?? title;
                        return (
                          <s-table-row key={id}>
                            <s-table-cell>
                              {image ? (
                                <s-thumbnail
                                  src={image}
                                  alt={imageAlt}
                                  size="small"
                                />
                              ) : (
                                <DefaultThumbnail />
                              )}
                            </s-table-cell>
                            <s-table-cell>
                              <s-text type="strong">{title}</s-text>
                            </s-table-cell>
                            <s-table-cell>
                              <s-button
                                icon="delete"
                                tone="critical"
                                variant="tertiary"
                                accessibilityLabel={`Remove ${title}`}
                                onClick={() => {
                                  setPickedExceptProducts((current) =>
                                    current.filter(
                                      (product) => product.id !== id,
                                    ),
                                  );
                                  onChange({
                                    ...conditions,
                                    exceptProductIds:
                                      conditions.exceptProductIds.filter(
                                        (productId) => productId !== id,
                                      ),
                                  });
                                }}
                              />
                            </s-table-cell>
                          </s-table-row>
                        );
                      })}
                    </s-table-body>
                  </s-table>
                </ClosedTable>
              ) : null}
            </s-stack>
          ) : (
            <s-stack direction="block" gap="small">
              <s-button
                id={`${idPrefix}-except-select-collections`}
                onClick={pickExceptCollections}
              >
                Select collections
              </s-button>
              {conditions.exceptCollectionIds.length > 0 ? (
                <ClosedTable>
                  <s-table variant="auto">
                    <s-table-header-row>
                      <s-table-header listSlot="inline">Image</s-table-header>
                      <s-table-header listSlot="primary">Title</s-table-header>
                      <s-table-header listSlot="secondary">
                        Products
                      </s-table-header>
                      <s-table-header listSlot="inline"> </s-table-header>
                    </s-table-header-row>
                    <s-table-body>
                      {conditions.exceptCollectionIds.map((id) => {
                        const local = pickedExceptCollections.find(
                          (collection) => collection.id === id,
                        );
                        const suggested = suggestions?.collections.find(
                          (collection) => collection.id === id,
                        );
                        const title = local?.title ?? suggested?.title ?? id;
                        const image = local?.image ?? null;
                        const productCount =
                          local?.productCount ?? suggested?.productCount ?? 0;
                        return (
                          <s-table-row key={id}>
                            <s-table-cell>
                              {image ? (
                                <s-thumbnail
                                  src={image}
                                  alt={title}
                                  size="small"
                                />
                              ) : (
                                <DefaultThumbnail />
                              )}
                            </s-table-cell>
                            <s-table-cell>
                              <s-text type="strong">{title}</s-text>
                            </s-table-cell>
                            <s-table-cell>
                              {productCount}{" "}
                              {productCount === 1 ? "product" : "products"}
                            </s-table-cell>
                            <s-table-cell>
                              <s-button
                                icon="delete"
                                tone="critical"
                                variant="tertiary"
                                accessibilityLabel={`Remove ${title}`}
                                onClick={() => {
                                  setPickedExceptCollections((current) =>
                                    current.filter(
                                      (collection) => collection.id !== id,
                                    ),
                                  );
                                  onChange({
                                    ...conditions,
                                    exceptCollectionIds:
                                      conditions.exceptCollectionIds.filter(
                                        (collectionId) => collectionId !== id,
                                      ),
                                  });
                                }}
                              />
                            </s-table-cell>
                          </s-table-row>
                        );
                      })}
                    </s-table-body>
                  </s-table>
                </ClosedTable>
              ) : null}
            </s-stack>
          )}
        </s-stack>
      ) : null}

      {preview.data?.error ? (
        <s-banner tone="critical">{preview.data.error}</s-banner>
      ) : null}
      {count === 0 ? (
        <s-text>
          No products match yet. Check the spelling or try fewer conditions.
        </s-text>
      ) : null}
      {typeof count === "number" && count > 5000 ? (
        <s-text>
          {"Very broad selection. We'll use the first 5,000 products."}
        </s-text>
      ) : null}
    </s-stack>
  );
}
