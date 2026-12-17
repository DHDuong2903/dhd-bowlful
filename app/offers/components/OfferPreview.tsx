import type {
  ProductCard,
  ProductVariantCard,
} from "../server/offers.server";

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
  products,
  variantsByProduct,
  variantDetailsLoading,
  variantDetailsError,
}: {
  title: string;
  products: ProductCard[];
  variantsByProduct: Record<string, ProductVariantCard[]>;
  variantDetailsLoading: boolean;
  variantDetailsError: string | null;
}) {
  return (
    <div className="bf-preview">
      <style>{`
        .bf-preview { color: #303030; }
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
          margin: 0;
          color: rgba(48, 48, 48, 0.68);
        }
        .bf-preview__action {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          min-height: 36px;
          padding: 6px 10px;
          box-sizing: border-box;
          border: 1px solid rgba(48, 48, 48, 0.16);
          border-radius: 8px;
          background: transparent;
          color: inherit;
          font: inherit;
          margin-block-start: auto;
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
          <h2 className="bf-preview__title">{title}</h2>
          <ul className="bf-preview__grid">
            {products.map((product) => {
              const variants = variantsByProduct[product.id];
              const firstAvailable = variants?.find(
                (variant) => variant.available,
              );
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
                  <p className="bf-preview__price">{product.price}</p>
                  {product.variantCount > 1 ? (
                    variants && variants.length > 0 ? (
                      <select
                        className="bf-preview__variant"
                        aria-label={`Choose a variant for ${product.title}`}
                        defaultValue={firstAvailable?.id ?? variants[0]?.id}
                        disabled={variants.every(
                          (variant) => !variant.available,
                        )}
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
                  <span className="bf-preview__action">Add</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
