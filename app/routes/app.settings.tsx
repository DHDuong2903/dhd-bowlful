import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { OfferErrorState, OfferSkeleton } from "../offers/components/OfferStatus";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return { ok: true };
};

export default function Settings() {
  return (
    <s-page heading="Settings">
      <s-section>
        <s-paragraph>
          Each offer keeps its own products, order, and product page title.
        </s-paragraph>
      </s-section>
    </s-page>
  );
}

export function HydrateFallback() {
  return <OfferSkeleton heading="Settings" />;
}

export function ErrorBoundary() {
  useRouteError();
  return <OfferErrorState />;
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
