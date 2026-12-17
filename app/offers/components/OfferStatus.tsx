import { useEffect } from "react";
import { useLocation, useNavigation } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";

export function OfferSkeleton({ heading }: { heading: string }) {
  return (
    <s-page heading={heading}>
      <s-section>
        <s-stack direction="block" gap="small">
          <s-spinner accessibilityLabel="Loading" />
          <s-box padding="small" background="subdued" borderRadius="base">
            <s-text>Loading</s-text>
          </s-box>
        </s-stack>
      </s-section>
    </s-page>
  );
}

export function useLeavingPath() {
  const navigation = useNavigation();
  const location = useLocation();
  const shopify = useAppBridge();
  const pathname = navigation.location?.pathname;
  const leaving =
    navigation.state === "loading" &&
    Boolean(pathname) &&
    pathname !== location.pathname;

  useEffect(() => {
    if (!leaving) return;
    shopify.loading(true);
    return () => {
      shopify.loading(false);
    };
  }, [leaving, shopify]);

  return leaving ? pathname : null;
}

export function OfferErrorState() {
  return (
    <s-page heading="Offers">
      <s-banner tone="critical" heading="Something went wrong">
        {"Something went wrong on our side. Your store isn't affected. Try again or contact support."}
      </s-banner>
    </s-page>
  );
}
