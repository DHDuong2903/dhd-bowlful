import { useEffect, useMemo, useRef, useState } from "react";
import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import {
  useFetcher,
  useLoaderData,
  useNavigate,
  useRevalidator,
  useRouteError,
} from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { SaveBar, useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import type { Selector } from "../offers/model/selector";
import {
  checkOfferProduct,
  getOffer,
  listSelectorProducts,
  loadSuggestions,
  previewOfferSelector,
  refreshOfferMembers,
  saveOffer,
  searchShopProducts,
  setOfferStatus,
  shopForDomain,
  withProductDetails,
  listProductVariants,
  enumerateForToggle,
  canActivateSelectors,
  type ProductCard,
  type ProductVariantCard,
} from "../offers/server/offers.server";
import {
  APP_ERROR,
  PRODUCT_ERROR,
  VARIANT_ERROR,
  parsePlacements,
  themeBlockUrls,
  validateOfferInput,
  type OfferInput,
} from "../offers/model/offer-form";
import { ProductSelector } from "../offers/components/ProductSelector";
import { SortableProductTable } from "../offers/components/SortableList";
import {
  OfferErrorState,
  OfferSkeleton,
} from "../offers/components/OfferStatus";
import { OfferBlock } from "../offers/components/OfferBlock";
import { OfferPreview } from "../offers/components/OfferPreview";
import { PlacementSettings } from "../offers/components/PlacementSettings";
import { DiscountSettings } from "../offers/components/DiscountSettings";
import { fieldChecked, fieldValue } from "../offers/components/field";
import { parseDiscountType } from "../offers/model/offer-discount";
import { loadShopCurrency } from "../offers/server/discount-sync.server";
import type { SelectorSuggestions } from "../offers/engine/selector-engine";
import { STYLE_DEFAULTS, type OfferStyle } from "../offers/model/offer-style";
import { TitleEditor } from "../offers/components/TitleEditor";
import {
  BUTTON_DEFAULT_SIZE,
  BUTTON_MAX_LENGTH,
  DEFAULT_BUTTON_TEXT,
  runsToPlainText,
  type TitleRun,
} from "../offers/model/title-runs";

const SAVE_BAR_ID = "offer-editor-save-bar";

type EditorOffer = {
  id: string | null;
  name: string;
  status: string;
  trigger: Selector;
  recommend: Selector;
  orderMode: "auto" | "manual";
  order: string[];
  excludedIds: string[];
  limit: number;
  skipInCart: boolean;
  discountType: "none" | "percent" | "amount";
  discountValue: string;
  placements: string[];
  title: string;
  titleRich: TitleRun[];
  buttonText: string;
  buttonRich: TitleRun[];
  style: OfferStyle;
  firstViewAt: string | null;
  membersDirty: boolean;
};

function offerFormInput(offer: EditorOffer): OfferInput {
  return {
    name: offer.name,
    title: offer.title,
    status: offer.status === "active" ? "active" : "inactive",
    trigger: offer.trigger,
    recommend: offer.recommend,
    orderMode: offer.orderMode,
    order: offer.order,
    excludedIds: offer.excludedIds,
    limit: offer.limit,
    skipInCart: offer.skipInCart,
    discountType: offer.discountType,
    discountValue: offer.discountValue,
    placements: offer.placements,
    style: offer.style,
    titleRich: offer.titleRich,
    buttonText: offer.buttonText,
    buttonRich: offer.buttonRich,
  };
}

function defaultOffer(): EditorOffer {
  return {
    id: null,
    name: "",
    status: "inactive",
    trigger: { mode: "products", productIds: [] },
    recommend: { mode: "products", productIds: [] },
    orderMode: "manual",
    order: [],
    excludedIds: [],
    limit: 4,
    skipInCart: true,
    discountType: "none",
    discountValue: "",
    placements: ["product_page"],
    title: "You might also need",
    titleRich: [{ text: "You might also need" }],
    buttonText: DEFAULT_BUTTON_TEXT,
    buttonRich: [{ text: DEFAULT_BUTTON_TEXT }],
    style: {},
    firstViewAt: null,
    membersDirty: false,
  };
}

function readJson(form: FormData, key: string, fallback: unknown) {
  try {
    return JSON.parse(String(form.get(key) ?? "null"));
  } catch {
    return fallback;
  }
}

function readInput(form: FormData): OfferInput {
  const status = String(form.get("status") ?? "inactive");
  const limitValue = String(form.get("limit") ?? "");
  return {
    name: String(form.get("name") ?? ""),
    title: String(form.get("title") ?? ""),
    status: status === "active" ? "active" : "inactive",
    trigger: readJson(form, "trigger", null),
    recommend: readJson(form, "recommend", null),
    orderMode:
      String(form.get("orderMode") ?? "auto") === "manual" ? "manual" : "auto",
    order: (readJson(form, "order", []) as string[]) ?? [],
    excludedIds: (readJson(form, "excludedIds", []) as string[]) ?? [],
    limit: limitValue.trim() === "" ? Number.NaN : Number(limitValue),
    skipInCart: form.get("skipInCart") === "true",
    discountType: parseDiscountType(form.get("discountType")),
    discountValue: String(form.get("discountValue") ?? ""),
    placements: parsePlacements(readJson(form, "placements", ["product_page"])),
    style: (readJson(form, "style", {}) as OfferStyle) ?? {},
    titleRich: (readJson(form, "titleRich", []) as TitleRun[]) ?? [],
    buttonText: String(form.get("buttonText") ?? DEFAULT_BUTTON_TEXT),
    buttonRich: (readJson(form, "buttonRich", []) as TitleRun[]) ?? [],
  };
}

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const shop = await shopForDomain(session.shop);
  const currencyRequest = loadShopCurrency(admin).catch((error: unknown) => {
    console.error(error);
    return null;
  });
  let suggestions: SelectorSuggestions | null = null;
  let suggestionError: string | null = null;
  try {
    suggestions = await loadSuggestions(admin);
  } catch {
    suggestionError = PRODUCT_ERROR;
  }
  const currencyCode = (await currencyRequest) ?? shop.currencyCode;

  const editorUrls = themeBlockUrls(
    session.shop,
    process.env.SHOPIFY_API_KEY || "",
  );

  if (params.id === "new") {
    return {
      offer: defaultOffer(),
      suggestions,
      suggestionError,
      currencyCode,
      themeBlockUrls: editorUrls,
      orderProducts: [] as ProductCard[],
    };
  }

  const offer = await getOffer(shop.id, params.id ?? "");
  if (!offer) {
    throw new Response("Not found", { status: 404 });
  }
  if (offer.membersDirty) {
    void refreshOfferMembers(admin, shop.id, offer.id).catch(() => undefined);
  }

  const recommendMembers = offer.members
    .filter((member) => member.side === "recommend")
    .map((member) => ({
      id: member.productId,
      handle: member.handle ?? "",
    }));

  return {
    offer: {
      id: offer.id,
      name: offer.name,
      status: offer.status,
      trigger: offer.trigger,
      recommend: offer.recommend,
      orderMode: "manual",
      order: offer.order,
      excludedIds: offer.excludedIds,
      limit: offer.limit,
      skipInCart: offer.skipInCart,
      discountType: offer.discountType,
      discountValue: offer.discountValue,
      placements: offer.placements,
      title: offer.title,
      titleRich:
        offer.titleRich.length > 0
          ? offer.titleRich
          : offer.title
            ? [{ text: offer.title }]
            : [],
      buttonText: offer.buttonText || DEFAULT_BUTTON_TEXT,
      buttonRich:
        offer.buttonRich.length > 0
          ? offer.buttonRich
          : [{ text: offer.buttonText || DEFAULT_BUTTON_TEXT }],
      style: offer.style,
      firstViewAt: offer.firstViewAt,
      membersDirty: offer.membersDirty,
    } satisfies EditorOffer,
    suggestions,
    suggestionError,
    currencyCode,
    themeBlockUrls: editorUrls,
    orderProducts: await withProductDetails(admin, recommendMembers).catch(
      () => [],
    ),
  };
};

export const action = async ({ request, params }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const shop = await shopForDomain(session.shop);
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  try {
    if (intent === "preview") {
      const selectorKey = String(form.get("selector") ?? "null");
      const preview = await previewOfferSelector(
        admin,
        JSON.parse(selectorKey),
      );
      return { ok: true as const, ...preview, selectorKey };
    }
    if (intent === "list") {
      const selectorKey = String(form.get("selector") ?? "null");
      const products = await listSelectorProducts(
        admin,
        JSON.parse(selectorKey),
      );
      return { ok: true as const, selectorKey, products };
    }
    if (intent === "variant-details") {
      const submittedIds = readJson(form, "ids", null);
      if (
        !Array.isArray(submittedIds) ||
        !submittedIds.every((id): id is string => typeof id === "string")
      ) {
        return {
          ok: false as const,
          intent: "variant-details" as const,
          requestKey: "[]",
          error: VARIANT_ERROR,
        };
      }
      const ids = [...new Set(submittedIds)];
      const requestKey = JSON.stringify(ids);
      if (ids.length > 8) {
        return {
          ok: false as const,
          intent: "variant-details" as const,
          requestKey,
          error: VARIANT_ERROR,
        };
      }
      try {
        const variantsByProduct = await listProductVariants(admin, ids);
        return {
          ok: true as const,
          intent: "variant-details" as const,
          requestKey,
          variantsByProduct,
        };
      } catch {
        return {
          ok: false as const,
          intent: "variant-details" as const,
          requestKey,
          error: VARIANT_ERROR,
        };
      }
    }
    if (intent === "details") {
      const ids = JSON.parse(String(form.get("ids") ?? "[]")) as string[];
      const products = await withProductDetails(
        admin,
        ids.map((id) => ({ id, handle: "" })),
      );
      return { ok: true as const, products };
    }
    if (intent === "search") {
      const products = await searchShopProducts(
        admin,
        String(form.get("query") ?? ""),
      );
      return { ok: true as const, products };
    }
    if (intent === "check") {
      const result = await checkOfferProduct(
        admin,
        shop.id,
        params.id ?? "",
        String(form.get("productId") ?? ""),
        {
          trigger: JSON.parse(String(form.get("trigger") ?? "null")),
          recommend: JSON.parse(String(form.get("recommend") ?? "null")),
          excludedIds: JSON.parse(String(form.get("excludedIds") ?? "[]")),
          limit: Number(form.get("limit") ?? 4),
          orderMode: String(form.get("orderMode") ?? "auto"),
          order: JSON.parse(String(form.get("order") ?? "[]")),
        },
      );
      return { ok: true as const, result };
    }
    if (intent === "status") {
      const id = params.id ?? "";
      const enabled = form.get("enabled") === "true";
      if (enabled) {
        const ready = await enumerateForToggle(admin, shop.id, id);
        if (!ready.ok) return ready;
        await setOfferStatus(shop.id, id, "active", admin);
      } else {
        await setOfferStatus(shop.id, id, "inactive", admin);
      }
      return { ok: true as const, saved: true };
    }
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes("discount") ||
        error.message.includes("Recommend list"))
    ) {
      return { ok: false as const, error: error.message };
    }
    return { ok: false as const, error: PRODUCT_ERROR };
  }

  const input = readInput(form);
  const errors = validateOfferInput(input);
  if (Object.keys(errors).length > 0) {
    return { ok: false as const, errors };
  }

  if (input.status === "active") {
    try {
      const ready = await canActivateSelectors(
        admin,
        input.trigger,
        input.recommend,
        input.excludedIds,
      );
      if (!ready.ok) {
        return { ok: false as const, error: ready.error };
      }
    } catch {
      return { ok: false as const, error: PRODUCT_ERROR };
    }
  }

  let saved;
  try {
    saved = await saveOffer(
      shop.id,
      params.id && params.id !== "new" ? params.id : null,
      input,
    );
  } catch (error) {
    console.error(error);
    return { ok: false as const, error: APP_ERROR };
  }
  if (!saved) return { ok: false as const, error: "Offer not found." };

  try {
    const refreshed = await refreshOfferMembers(admin, shop.id, saved.id, true);
    if (!refreshed.refreshed) {
      return {
        ok: false as const,
        error:
          "Offer saved, but its products couldn't be refreshed. Try again.",
      };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return {
      ok: false as const,
      error:
        message ===
          "This discount covers too many products. Narrow the Recommend list." ||
        message.startsWith("Offer saved, but the discount")
          ? message
          : "Offer saved, but its products couldn't be refreshed. Try again.",
    };
  }
  return { ok: true as const, saved: true, id: saved.id };
};

export default function OfferEditor() {
  const data = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const preview = useFetcher<{
    products?: ProductCard[];
    selectorKey?: string;
  }>();
  const variantDetailsFetcher = useFetcher<typeof action>();
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const revalidate = revalidator.revalidate;
  const shopify = useAppBridge();
  const toastedSave = useRef<unknown>(null);
  const [offer, setOffer] = useState<EditorOffer>(data.offer);
  const [saved, setSaved] = useState<EditorOffer>(data.offer);
  const [tab, setTab] = useState<"offer" | "display">("offer");
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [orderProducts, setOrderProducts] = useState(data.orderProducts);
  const [variantsByProduct, setVariantsByProduct] = useState<
    Record<string, ProductVariantCard[]>
  >({});
  const [loadedVariantRequestKey, setLoadedVariantRequestKey] = useState<
    string | null
  >(null);
  const [variantDetailsError, setVariantDetailsError] = useState<string | null>(
    null,
  );
  const [triggerCount, setTriggerCount] = useState<number | null>(null);
  const [recommendCount, setRecommendCount] = useState<number | null>(null);
  const remainingRecommend =
    recommendCount == null
      ? null
      : Math.max(0, recommendCount - offer.excludedIds.length);
  const activationBlocked = triggerCount === 0 || remainingRecommend === 0;

  const loadedOffer = JSON.stringify(data.offer);

  useEffect(() => {
    setOffer(data.offer);
    setSaved(data.offer);
    setOrderProducts(data.orderProducts);
    setShowValidationErrors(false);
  }, [loadedOffer]);

  const dirty = useMemo(
    () => JSON.stringify(offer) !== JSON.stringify(saved),
    [offer, saved],
  );

  useEffect(() => {
    if (!data.offer.membersDirty || !data.offer.id) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - started > 30000) {
        window.clearInterval(timer);
        return;
      }
      revalidate();
    }, 2000);
    return () => window.clearInterval(timer);
  }, [data.offer.membersDirty, data.offer.id, revalidate]);

  useEffect(() => {
    if (!fetcher.data || toastedSave.current === fetcher.data) return;
    if ("ok" in fetcher.data && fetcher.data.ok && "saved" in fetcher.data) {
      toastedSave.current = fetcher.data;
      shopify.toast.show("Saved");
      setSaved(offer);
      setShowValidationErrors(false);
      const savedId = "id" in fetcher.data ? fetcher.data.id : null;
      if (savedId && !offer.id) {
        void shopify.saveBar.hide(SAVE_BAR_ID).then(() => {
          navigate(`/app/offers/${savedId}`);
        });
      } else {
        void shopify.saveBar.hide(SAVE_BAR_ID);
      }
    }
  }, [fetcher.data, navigate, offer, shopify]);

  const recommendKey = JSON.stringify(offer.recommend);
  const submitPreview = preview.submit;

  useEffect(() => {
    const recommend = JSON.parse(recommendKey) as EditorOffer["recommend"];
    if (
      recommend.mode === "conditions" &&
      (recommend.groups.length === 0 ||
        recommend.groups.some((group) => group.values.length === 0))
    ) {
      return;
    }
    if (recommend.mode === "products" && recommend.productIds.length === 0)
      return;
    if (recommend.mode === "collection" && recommend.collectionIds.length === 0)
      return;
    submitPreview(
      { intent: "list", selector: recommendKey },
      { method: "post" },
    );
  }, [recommendKey, submitPreview]);

  useEffect(() => {
    if (preview.data?.products && preview.data.selectorKey === recommendKey) {
      setOrderProducts(preview.data.products);
    }
  }, [preview.data, recommendKey]);

  const visibleOrder = orderProducts.filter(
    (product) => !offer.excludedIds.includes(product.id),
  );
  const ordered =
    offer.orderMode === "manual" && offer.order.length > 0
      ? [
          ...offer.order
            .map((id) => visibleOrder.find((product) => product.id === id))
            .filter((product): product is ProductCard => Boolean(product)),
          ...visibleOrder.filter(
            (product) => !offer.order.includes(product.id),
          ),
        ]
      : visibleOrder;
  const missingOrdered =
    orderProducts.length > 0 &&
    offer.order.some(
      (id) => !orderProducts.some((product) => product.id === id),
    );
  const previewCards = ordered.slice(0, offer.limit);
  const variantProductIds = previewCards
    .filter((product) => product.variantCount > 1)
    .map((product) => product.id)
    .sort();
  const variantRequestKey = JSON.stringify(variantProductIds);
  const submitVariantDetails = variantDetailsFetcher.submit;

  useEffect(() => {
    if (variantRequestKey === "[]") return;
    setLoadedVariantRequestKey(null);
    setVariantDetailsError(null);
    submitVariantDetails(
      { intent: "variant-details", ids: variantRequestKey },
      { method: "post" },
    );
  }, [variantRequestKey, submitVariantDetails]);

  useEffect(() => {
    const result = variantDetailsFetcher.data;
    if (
      !result ||
      !("intent" in result) ||
      result.intent !== "variant-details" ||
      result.requestKey !== variantRequestKey
    ) {
      return;
    }
    setLoadedVariantRequestKey(variantRequestKey);
    if ("variantsByProduct" in result) {
      setVariantsByProduct((current) => ({
        ...current,
        ...result.variantsByProduct,
      }));
    }
    setVariantDetailsError(
      "error" in result && typeof result.error === "string"
        ? result.error
        : null,
    );
  }, [variantDetailsFetcher.data, variantRequestKey]);
  const variantDetailsLoading =
    variantProductIds.length > 0 &&
    loadedVariantRequestKey !== variantRequestKey &&
    !variantDetailsError;

  function update(patch: Partial<EditorOffer>) {
    setShowValidationErrors(false);
    setOffer((current) => ({ ...current, ...patch }));
  }

  function save() {
    setShowValidationErrors(true);
    const validationErrors = validateOfferInput(offerFormInput(offer));
    if (Object.keys(validationErrors).length > 0) {
      if (
        validationErrors.trigger ||
        validationErrors.recommend ||
        validationErrors.limit ||
        validationErrors.discountValue
      ) {
        setTab("offer");
      } else if (validationErrors.title || validationErrors.buttonText) {
        setTab("display");
      }
      return;
    }

    fetcher.submit(
      {
        intent: "save",
        name: offer.name,
        title: offer.title,
        status: offer.status,
        trigger: JSON.stringify(offer.trigger),
        recommend: JSON.stringify(offer.recommend),
        orderMode: "manual",
        order: JSON.stringify(
          (offer.recommend.mode === "products"
            ? offer.recommend.productIds
            : offer.order.length > 0
              ? offer.order
              : ordered.map((product) => product.id)
          ).slice(0, 50),
        ),
        excludedIds: JSON.stringify(offer.excludedIds),
        limit: String(offer.limit),
        skipInCart: offer.skipInCart ? "true" : "false",
        discountType: offer.discountType,
        discountValue: offer.discountValue,
        placements: JSON.stringify(offer.placements),
        style: JSON.stringify(offer.style),
        titleRich: JSON.stringify(offer.titleRich),
        buttonText: offer.buttonText,
        buttonRich: JSON.stringify(offer.buttonRich),
      },
      { method: "post" },
    );
  }

  const errors = useMemo(
    () =>
      showValidationErrors ? validateOfferInput(offerFormInput(offer)) : {},
    [offer, showValidationErrors],
  );
  const offerTabError = Boolean(
    errors.trigger ||
      errors.recommend ||
      errors.limit ||
      errors.discountValue,
  );
  const displayTabError = Boolean(errors.title || errors.buttonText);
  return (
    <s-page heading={offer.name || "Create offer"}>
      <s-link
        slot="breadcrumb-actions"
        href="/app/offers"
        onClick={(event) => {
          event.preventDefault();
          if (!dirty) {
            navigate("/app/offers");
            return;
          }
          void shopify.saveBar.leaveConfirmation().then(() => {
            navigate("/app/offers");
          });
        }}
      >
        Offers
      </s-link>
      <SaveBar id={SAVE_BAR_ID} open={dirty}>
        <button
          variant="primary"
          onClick={save}
          {...(fetcher.state !== "idle" ? { loading: "" } : {})}
        >
          Save
        </button>
        <button
          onClick={() => {
            setOffer(saved);
            setShowValidationErrors(false);
          }}
        >
          Discard
        </button>
      </SaveBar>

      {data.suggestionError ? (
        <s-banner tone="critical">{data.suggestionError}</s-banner>
      ) : null}
      {fetcher.data && "error" in fetcher.data && fetcher.data.error ? (
        <s-banner tone="critical">{fetcher.data.error}</s-banner>
      ) : null}
      <s-grid
        gridTemplateColumns="repeat(auto-fit, minmax(280px, 1fr))"
        gap="small"
        columnGap="small-100"
        alignItems="start"
      >
        <s-stack direction="block" gap="small-100">
          <s-stack
            direction="inline"
            gap="small-100"
            justifyContent="space-between"
            alignItems="center"
          >
            <s-stack direction="inline" gap="small-100">
              <s-button
                variant={tab === "offer" ? "primary" : "tertiary"}
                tone={offerTabError ? "critical" : undefined}
                onClick={() => setTab("offer")}
              >
                Offer
              </s-button>
              <s-button
                variant={tab === "display" ? "primary" : "tertiary"}
                tone={displayTabError ? "critical" : undefined}
                onClick={() => setTab("display")}
              >
                Display
              </s-button>
            </s-stack>
            <s-switch
              label={offer.status === "active" ? "Active" : "Inactive"}
              checked={offer.status === "active"}
              disabled={activationBlocked && offer.status !== "active"}
              onChange={(event) => {
                const checked = fieldChecked(event);
                update({
                  status: checked ? "active" : "inactive",
                });
              }}
            />
          </s-stack>

          <div hidden={tab !== "offer"}>
            <s-stack direction="block" gap="small-100">
              <s-section>
                <s-stack direction="block" gap="small-200">
                  <s-text-field
                    id="offer-name"
                    label="Offer name"
                    value={offer.name}
                    maxLength={60}
                    error={errors?.name}
                    onInput={(event) => update({ name: fieldValue(event) })}
                  />
                  {activationBlocked && offer.status !== "active" ? (
                    <s-text>
                      No products match yet. Check the spelling or try fewer
                      conditions.
                    </s-text>
                  ) : null}
                </s-stack>
              </s-section>

              <OfferBlock title="When a customer views">
                <ProductSelector
                  label="When a customer views"
                  idPrefix="trigger"
                  value={offer.trigger}
                  suggestions={data.suggestions}
                  error={errors.trigger}
                  errors={errors}
                  onCount={setTriggerCount}
                  onChange={(trigger) => update({ trigger })}
                />
              </OfferBlock>

              <OfferBlock title="Recommend">
            <ProductSelector
              label="Recommend"
              idPrefix="recommend"
              value={offer.recommend}
              suggestions={data.suggestions}
              recommend
              error={errors.recommend}
              errors={errors}
              onCount={setRecommendCount}
              onRemoveProduct={(id) =>
                update({
                  excludedIds: offer.excludedIds.includes(id)
                    ? offer.excludedIds
                    : [...offer.excludedIds, id],
                })
              }
              onChange={(recommend) => {
                if (JSON.stringify(recommend) !== recommendKey) {
                  setOrderProducts([]);
                  setRecommendCount(null);
                }
                update({ recommend });
              }}
            />

            {offer.recommend.mode !== "products" && ordered.length > 0 ? (
              <SortableProductTable
                items={ordered.map((product) => ({
                  id: product.id,
                  title: product.title,
                  image: product.image,
                  imageAlt: product.imageAlt,
                  variantCount: product.variantCount,
                  variantTotal: product.variantCount,
                }))}
                limit={offer.limit}
                onChange={(items) => {
                  const next = items
                    .map((item) =>
                      orderProducts.find((product) => product.id === item.id),
                    )
                    .filter((product): product is ProductCard =>
                      Boolean(product),
                    );
                  setOrderProducts([
                    ...next,
                    ...orderProducts.filter(
                      (product) => !next.some((item) => item.id === product.id),
                    ),
                  ]);
                  update({
                    orderMode: "manual",
                    order: next.slice(0, 50).map((item) => item.id),
                  });
                }}
                onRemove={(id) =>
                  update({
                    excludedIds: [...offer.excludedIds, id],
                    order: offer.order.filter((item) => item !== id),
                  })
                }
              />
            ) : null}

            {missingOrdered ? (
              <s-text>One product in your list is no longer available.</s-text>
            ) : null}

            <s-number-field
              id="offer-limit"
              label="Show up to"
              value={Number.isNaN(offer.limit) ? "" : String(offer.limit)}
              min={1}
              max={8}
              step={1}
              inputMode="numeric"
              error={errors?.limit}
              onInput={(event) =>
                update({
                  limit:
                    fieldValue(event).trim() === ""
                      ? Number.NaN
                      : Number(fieldValue(event)),
                })
              }
            />
                <s-checkbox
                  label="Skip items already in the cart"
                  checked={offer.skipInCart}
                  onChange={(event) =>
                    update({
                      skipInCart: fieldChecked(event),
                    })
                  }
                />
                <DiscountSettings
                  type={offer.discountType}
                  value={offer.discountValue}
                  currencyCode={data.currencyCode}
                  error={errors?.discountValue}
                  onChange={update}
                />
              </OfferBlock>
            </s-stack>
          </div>

          <div hidden={tab !== "display"}>
            <s-stack direction="block" gap="small-100">
              <OfferBlock title="Show it on">
                <PlacementSettings
                  placements={offer.placements}
                  urls={data.themeBlockUrls}
                  onChange={(placements) => update({ placements })}
                />
              </OfferBlock>

              <OfferBlock
                title="Appearance"
                action={
                  <s-button
                    variant="tertiary"
                    onClick={() =>
                      update({
                        title: "You might also need",
                        titleRich: [{ text: "You might also need" }],
                        buttonText: DEFAULT_BUTTON_TEXT,
                        buttonRich: [{ text: DEFAULT_BUTTON_TEXT }],
                        style: {},
                      })
                    }
                  >
                    Reset
                  </s-button>
                }
              >
                <TitleEditor
                  label="Title upsell"
                  value={offer.titleRich}
                  error={errors?.title}
                  fillColor={offer.style.backgroundColor ?? ""}
                  fillDefault={STYLE_DEFAULTS.backgroundColor}
                  fillLabel="Block background"
                  onFillColor={(backgroundColor) => {
                    const next = { ...offer.style };
                    if (backgroundColor) next.backgroundColor = backgroundColor;
                    else delete next.backgroundColor;
                    update({ style: next });
                  }}
                  onChange={(runs) =>
                    update({
                      titleRich: runs,
                      title: runsToPlainText(runs),
                    })
                  }
                />
                <TitleEditor
                  label="Add button"
                  showEmoji={false}
                  defaultBold={false}
                  maxLength={BUTTON_MAX_LENGTH}
                  defaultSize={BUTTON_DEFAULT_SIZE}
                  value={offer.buttonRich}
                  error={errors?.buttonText}
                  fillColor={offer.style.buttonBackground ?? ""}
                  fillDefault={STYLE_DEFAULTS.buttonBackground}
                  fillLabel="Button background"
                  onFillColor={(buttonBackground) => {
                    const next = { ...offer.style };
                    if (buttonBackground) next.buttonBackground = buttonBackground;
                    else delete next.buttonBackground;
                    update({ style: next });
                  }}
                  onChange={(runs) =>
                    update({
                      buttonRich: runs,
                      buttonText: runsToPlainText(runs),
                    })
                  }
                />
              </OfferBlock>
            </s-stack>
          </div>
        </s-stack>

        <div
          style={{
            position: "sticky",
            top: 12,
            alignSelf: "start",
          }}
        >
          <s-section>
            <s-stack direction="block" gap="small-200">
              <s-heading>Preview</s-heading>
              <OfferPreview
                title={offer.title}
                titleRuns={offer.titleRich}
                buttonText={offer.buttonText}
                buttonRuns={offer.buttonRich}
                products={previewCards}
                discountType={offer.discountType}
                discountValue={offer.discountValue}
                variantsByProduct={variantsByProduct}
                variantDetailsLoading={variantDetailsLoading}
                variantDetailsError={variantDetailsError}
                style={offer.style}
              />
            </s-stack>
          </s-section>
        </div>
      </s-grid>
    </s-page>
  );
}

export function HydrateFallback() {
  return <OfferSkeleton heading="Offer" />;
}

export function ErrorBoundary() {
  useRouteError();
  return <OfferErrorState />;
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
