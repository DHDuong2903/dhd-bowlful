import { useEffect, useState } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import {
  togglePlacement,
  type Placement,
  type themeBlockUrls,
} from "../model/offer-form";
import { themeBlockStatus } from "../model/theme-embed";
import { fieldChecked } from "./field";

type BlockPlacement = "product_page" | "cart_page";

const OPTIONS: { key: Placement; label: string }[] = [
  { key: "product_page", label: "Product page" },
  { key: "cart_page", label: "Cart page" },
  { key: "cart_drawer", label: "Cart drawer" },
];

export function PlacementSettings({
  placements,
  urls,
  onChange,
}: {
  placements: string[];
  urls: ReturnType<typeof themeBlockUrls>;
  onChange: (placements: string[]) => void;
}) {
  const shopify = useAppBridge();
  const [status, setStatus] = useState<Record<BlockPlacement, boolean> | null>(
    null,
  );
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let request = 0;

    const load = async () => {
      const current = ++request;
      try {
        const extensions = await shopify.app.extensions();
        if (cancelled || current !== request) return;
        setStatus(themeBlockStatus(extensions));
        setError(false);
      } catch (err) {
        console.error("Failed to load the published theme block status.", err);
        if (cancelled || current !== request) return;
        setError(true);
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };

    void load();
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [retry, shopify]);

  return (
    <>
      {OPTIONS.map(({ key, label }) => {
        const checked = placements.includes(key);
        const blockKey =
          key === "product_page" || key === "cart_page" ? key : null;
        return (
          <s-stack key={key} direction="block" gap="small-200">
            <s-checkbox
              label={label}
              checked={checked}
              onChange={(event) =>
                onChange(togglePlacement(placements, key, fieldChecked(event)))
              }
            />
            {checked && blockKey ? (
              error ? (
                <s-stack direction="inline" gap="small" alignItems="center">
                  <s-text>Couldn&apos;t load the theme block status.</s-text>
                  <s-button
                    variant="tertiary"
                    onClick={() => {
                      setError(false);
                      setStatus(null);
                      setRetry((value) => value + 1);
                    }}
                  >
                    Try again
                  </s-button>
                </s-stack>
              ) : status ? (
                <s-stack direction="inline" gap="small" alignItems="center">
                  <s-button
                    variant={status[blockKey] ? "secondary" : "primary"}
                    href={
                      status[blockKey]
                        ? urls[blockKey].edit
                        : urls[blockKey].add
                    }
                    target="_blank"
                  >
                    {status[blockKey] ? "Edit block" : "Add block"}
                  </s-button>
                  {status[blockKey] ? (
                    <s-badge tone="success">Added</s-badge>
                  ) : (
                    <s-badge tone="critical">Not added</s-badge>
                  )}
                </s-stack>
              ) : (
                <s-spinner accessibilityLabel="Loading theme block status" />
              )
            ) : null}
          </s-stack>
        );
      })}
    </>
  );
}
