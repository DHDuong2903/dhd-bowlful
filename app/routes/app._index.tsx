import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useEffect, useState } from "react";
import { useLoaderData, useNavigate, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { listOffers, shopForDomain } from "../offers/server/offers.server";
import { themeBlockUrls, themeEditorUrl } from "../offers/model/offer-form";
import { isActiveOffersEmbed } from "../offers/model/theme-embed";
import {
  OfferErrorState,
  OfferSkeleton,
  useLeavingPath,
} from "../offers/components/OfferStatus";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = await shopForDomain(session.shop);
  const offers = await listOffers(shop.id);
  const added = offers.some((offer) => offer.firstViewAt);

  return {
    added,
    themeEditorUrl: themeEditorUrl(
      session.shop,
      process.env.SHOPIFY_API_KEY || "",
    ),
    productBlockUrl: themeBlockUrls(
      session.shop,
      process.env.SHOPIFY_API_KEY || "",
    ).product_page.add,
  };
};

export default function AppIndex() {
  const {
    added,
    themeEditorUrl: editorUrl,
    productBlockUrl,
  } = useLoaderData<typeof loader>();
  const navigate = useNavigate();
  const leavingPath = useLeavingPath();

  return (
    <s-page heading="Bowlful">
      <s-stack direction="block" gap="small">
        <s-heading fontSize="large-300">Welcome</s-heading>
        <ThemeEmbedStatus editorUrl={editorUrl} />
        <s-section>
          <s-paragraph>Set up your first offer and see it on your store.</s-paragraph>
          <s-stack direction="block" gap="small">
            <s-stack
              direction="inline"
              gap="small"
              justifyContent="space-between"
              alignItems="center"
            >
              <s-text>Create your first offer</s-text>
              <s-button
                variant="primary"
                loading={leavingPath === "/app/offers/new"}
                onClick={() => navigate("/app/offers/new")}
              >
                Create your first offer
              </s-button>
            </s-stack>
            <s-stack
              direction="inline"
              gap="small"
              justifyContent="space-between"
              alignItems="center"
            >
              <s-text>Add the block to your product page</s-text>
              <s-button variant="primary" href={productBlockUrl} target="_top">
                Add the block to your product page
              </s-button>
            </s-stack>
            <s-stack
              direction="inline"
              gap="small"
              justifyContent="space-between"
              alignItems="center"
            >
              <s-text>Check that it works</s-text>
              <s-badge tone={added ? "success" : "neutral"}>
                {added ? "Added" : "Not added"}
              </s-badge>
            </s-stack>
          </s-stack>
        </s-section>
      </s-stack>
    </s-page>
  );
}

function ThemeEmbedStatus({ editorUrl }: { editorUrl: string }) {
  const shopify = useAppBridge();
  const [status, setStatus] = useState<"loading" | "error" | "on" | "off">(
    "loading",
  );
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadStatus = async () => {
      try {
        const extensions = await shopify.app.extensions();
        const isActive = extensions.some(
          (extension) =>
            extension.type === "theme_app_extension" &&
            extension.activations.some(isActiveOffersEmbed),
        );
        if (!cancelled) setStatus(isActive ? "on" : "off");
      } catch (error) {
        console.error("Failed to load the published theme app embed status.", error);
        if (!cancelled) setStatus("error");
      }
    };

    void loadStatus();
    return () => {
      cancelled = true;
    };
  }, [retry, shopify]);

  return (
    <s-section>
      <s-stack
        direction="inline"
        gap="small"
        justifyContent="space-between"
        alignItems="center"
      >
        <s-stack direction="inline" gap="small" alignItems="center">
          <s-text>App embed</s-text>
          {status === "loading" ? (
            <s-spinner accessibilityLabel="Loading app embed status" />
          ) : status === "error" ? null : (
            <s-badge tone={status === "on" ? "success" : "neutral"}>
              {status === "on" ? "On" : "Off"}
            </s-badge>
          )}
        </s-stack>
        {status === "error" ? (
          <s-stack direction="inline" gap="small" alignItems="center">
            <s-text>Couldn&apos;t load the app embed status.</s-text>
            <s-button
              variant="tertiary"
              onClick={() => {
                setStatus("loading");
                setRetry((current) => current + 1);
              }}
            >
              Try again
            </s-button>
          </s-stack>
        ) : status === "loading" ? null : (
          <s-button variant="primary" href={editorUrl} target="_top">
            {status === "on" ? "Disable Bowlful" : "Enable Bowlful"}
          </s-button>
        )}
      </s-stack>
    </s-section>
  );
}

export function HydrateFallback() {
  return <OfferSkeleton heading="Bowlful" />;
}

export function ErrorBoundary() {
  const error = useRouteError();
  if (error) return <OfferErrorState />;
  return <OfferErrorState />;
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
