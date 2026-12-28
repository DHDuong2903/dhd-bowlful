import type {
  ProductCard,
  ProductVariantCard,
} from "../server/offers.server";
import { useState, type CSSProperties, type ReactNode } from "react";
import { styleVars, type OfferStyle } from "../model/offer-style";
import type { TitleRun } from "../model/title-runs";
import {
  discountedAmount,
  type DiscountType,
} from "../model/offer-discount";

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return amount.toFixed(2);
  }
}

function PreviewPrice({
  amount,
  currency,
  discountType,
  discountValue,
}: {
  amount: number;
  currency: string;
  discountType: DiscountType;
  discountValue: string;
}) {
  const sale = discountedAmount(amount, discountType, discountValue);
  if (sale == null) {
    return <p className="bf-preview__price">{formatMoney(amount, currency)}</p>;
  }
  return (
    <p className="bf-preview__price">
      <s className="bf-preview__price-was">{formatMoney(amount, currency)}</s>
      <span className="bf-preview__price-sale">
        {formatMoney(sale, currency)}
      </span>
    </p>
  );
}

function RunText({ run }: { run: TitleRun }) {
  const spanStyle: CSSProperties = {};
  if (run.color) spanStyle.color = run.color;
  if (run.size) spanStyle.fontSize = run.size;
  let node: ReactNode =
    run.color || run.size ? <span style={spanStyle}>{run.text}</span> : run.text;
  if (run.italic) node = <em>{node}</em>;
  if (run.bold) node = <strong>{node}</strong>;
  return <>{node}</>;
}

function Bone({ width }: { width: `${number}%` }) {
  return (
    <div
      style={{
        width,
        height: 12,
        borderRadius: 4,
        background: "rgba(48, 48, 48, 0.08)",
      }}
    />
  );
}

export function OfferPreview({
  title,
  titleRuns = [],
  buttonText = "Add",
  buttonRuns = [],
  products,
  discountType = "none",
  discountValue = "",
  variantsByProduct,
  variantDetailsLoading,
  variantDetailsError,
  style = {},
}: {
  title: string;
  titleRuns?: TitleRun[];
  buttonText?: string;
  buttonRuns?: TitleRun[];
  products: ProductCard[];
  discountType?: DiscountType;
  discountValue?: string;
  variantsByProduct: Record<string, ProductVariantCard[]>;
  variantDetailsLoading: boolean;
  variantDetailsError: string | null;
  style?: OfferStyle;
}) {
  const [variantChoice, setVariantChoice] = useState<Record<string, string>>(
    {},
  );
  return (
    <div className="bf-preview" style={styleVars(style)}>
      <style>{`
        .bf-preview { color: var(--bf-color, #303030); }
        .bf-preview__page {
          display: grid;
          grid-template-columns: minmax(88px, 0.8fr) minmax(120px, 1.2fr);
          gap: 12px;
          margin-bottom: 16px;
        }
        .bf-preview__media {
          min-height: 180px;
          border-radius: 8px;
          background: rgba(48, 48, 48, 0.08);
        }
        .bf-preview__bones {
          display: flex;
          flex-direction: column;
          gap: 12px;
          justify-content: center;
        }
        .bf-preview__title {
          margin: 0 0 12px;
          font-size: 1.15em;
          line-height: 1.3;
          font-weight: 650;
        }
        .bf-preview__grid {
          display: flex;
          align-items: stretch;
          width: 100%;
          overflow-x: auto;
          overflow-y: hidden;
          scrollbar-color: rgba(48, 48, 48, 0.2) transparent;
          scrollbar-width: thin;
          gap: 12px;
          margin: 0;
          padding: 0 0 6px;
          list-style: none;
        }
        .bf-preview__grid::-webkit-scrollbar {
          height: 4px;
        }
        .bf-preview__grid::-webkit-scrollbar-thumb {
          border-radius: 4px;
          background: rgba(48, 48, 48, 0.2);
        }
        .bf-preview__offer {
          border: 1px solid rgba(48, 48, 48, 0.16);
          border-radius: 8px;
          background: var(--bf-bg, #ffffff);
          padding: 12px;
        }
        .bf-preview__card {
          display: flex;
          flex: 0 0 140px;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 6px;
          width: 140px;
          min-height: 220px;
          min-width: 0;
          box-sizing: border-box;
          border: 1px solid rgba(48, 48, 48, 0.16);
          border-radius: 8px;
          background: var(--bf-card-bg, #ffffff);
          padding: 10px;
        }
        .bf-preview__image {
          display: block;
          width: 64px;
          height: 64px;
          object-fit: cover;
          border-radius: 8px;
          background: rgba(48, 48, 48, 0.08);
        }
        .bf-preview__name {
          margin: 0;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          line-height: 1.3;
        }
        .bf-preview__price {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          align-items: baseline;
          gap: 0 6px;
          width: 100%;
          min-width: 0;
          margin: 0;
          color: rgba(48, 48, 48, 0.68);
          font-size: 0.875em;
          line-height: 1.35;
          overflow-wrap: break-word;
        }
        .bf-preview__price-was,
        .bf-preview__price-sale {
          max-width: 100%;
        }
        .bf-preview__price-sale {
          color: #303030;
          font-weight: 650;
        }
        .bf-preview__action {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: center;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          min-height: 36px;
          padding: 6px 8px;
          box-sizing: border-box;
          border: 1px solid rgba(48, 48, 48, 0.16);
          border-radius: 8px;
          background: var(--bf-btn-bg, transparent);
          color: var(--bf-btn-color, inherit);
          font: inherit;
          margin-block-start: auto;
          text-align: center;
          line-height: 1.2;
          white-space: normal;
          overflow-wrap: anywhere;
          word-break: break-word;
        }
        .bf-preview__action > * {
          max-width: 100%;
          min-width: 0;
        }
        .bf-preview__variant {
          width: 100%;
          min-height: 36px;
          padding: 6px 10px;
          box-sizing: border-box;
          border: 1px solid rgba(48, 48, 48, 0.16);
          border-radius: 8px;
          background: transparent;
          color: inherit;
          font: inherit;
        }
        .bf-preview__variant-error {
          margin: 0;
          color: #b42318;
        }
      `}</style>
      <div className="bf-preview__page" aria-hidden="true">
        <div className="bf-preview__media" />
        <div className="bf-preview__bones">
          <Bone width="36%" />
          <Bone width="82%" />
          <Bone width="64%" />
          <Bone width="90%" />
          <Bone width="54%" />
          <Bone width="72%" />
          <Bone width="40%" />
          <Bone width="28%" />
        </div>
      </div>
      {products.length === 0 ? (
        <s-text color="subdued">
          No products match yet. Check the spelling or try fewer conditions.
        </s-text>
      ) : (
        <div className="bf-preview__offer">
          <h2 className="bf-preview__title">
            {titleRuns.length > 0
              ? titleRuns.map((run, index) => (
                  <RunText key={index} run={run} />
                ))
              : title}
          </h2>
          <ul className="bf-preview__grid">
            {products.map((product) => {
              const variants = variantsByProduct[product.id];
              const firstAvailable = variants?.find(
                (variant) => variant.available,
              );
              const selectedId =
                variantChoice[product.id] ??
                firstAvailable?.id ??
                variants?.[0]?.id;
              const selected = variants?.find(
                (variant) => variant.id === selectedId,
              );
              const amount = selected?.priceAmount ?? product.priceAmount;
              const currency =
                selected?.currencyCode ?? product.currencyCode ?? "USD";
              return (
                <li key={product.id} className="bf-preview__card">
                  {product.image ? (
                    <img
                      className="bf-preview__image"
                      src={product.image}
                      alt={product.imageAlt || product.title}
                      width={400}
                      height={400}
                    />
                  ) : (
                    <div className="bf-preview__image" aria-hidden="true" />
                  )}
                  <p className="bf-preview__name">{product.title}</p>
                  <PreviewPrice
                    amount={amount}
                    currency={currency}
                    discountType={discountType}
                    discountValue={discountValue}
                  />
                  {product.variantCount > 1 ? (
                    variants && variants.length > 0 ? (
                      <select
                        className="bf-preview__variant"
                        aria-label={`Choose a variant for ${product.title}`}
                        value={selectedId}
                        disabled={variants.every(
                          (variant) => !variant.available,
                        )}
                        onChange={(event) =>
                          setVariantChoice((current) => ({
                            ...current,
                            [product.id]: event.currentTarget.value,
                          }))
                        }
                      >
                        {variants.map((variant) => (
                          <option
                            key={variant.id}
                            value={variant.id}
                            disabled={!variant.available}
                          >
                            {variant.title}
                            {variant.available ? "" : " (Sold out)"}
                          </option>
                        ))}
                      </select>
                    ) : variantDetailsError ? (
                      <p className="bf-preview__variant-error" role="alert">
                        {variantDetailsError}
                      </p>
                    ) : (
                      <select
                        className="bf-preview__variant"
                        aria-label={`Choose a variant for ${product.title}`}
                        disabled
                      >
                        <option>
                          {!variants && variantDetailsLoading
                            ? "Loading variants..."
                            : "No variants available"}
                        </option>
                      </select>
                    )
                  ) : null}
                  <span className="bf-preview__action">
                    {buttonRuns.length > 0
                      ? buttonRuns.map((run, index) => (
                          <RunText key={index} run={run} />
                        ))
                      : buttonText || "Add"}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
