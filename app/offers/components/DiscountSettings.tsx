import { currencySymbol, type DiscountType } from "../model/offer-discount";
import { fieldValue } from "./field";

const OPTIONS: { value: DiscountType; label: string }[] = [
  { value: "none", label: "None" },
  { value: "percent", label: "Percentage" },
  { value: "amount", label: "Amount" },
];

export function DiscountSettings({
  type,
  value,
  currencyCode,
  error,
  onChange,
}: {
  type: DiscountType;
  value: string;
  currencyCode: string | null;
  error?: string;
  onChange: (next: { discountType?: DiscountType; discountValue?: string }) => void;
}) {
  const percent = type === "percent";

  return (
    <s-stack direction="block" gap="small-200">
      <style>{`
        .bf-discount {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-inline-size: 0;
          margin: 0;
          padding: 0;
          border: 0;
        }
        .bf-discount__label {
          float: left;
          width: 100%;
          padding: 0;
        }
        .bf-discount__options {
          display: flex;
          flex-wrap: wrap;
          column-gap: 16px;
          row-gap: 4px;
        }
        .bf-discount__option {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding-block: 4px;
          cursor: pointer;
        }
        .bf-discount__option input {
          appearance: none;
          flex: none;
          inline-size: 16px;
          block-size: 16px;
          margin: 0;
          border-radius: 50%;
          background: transparent;
          box-shadow: inset 0 0 0 1px #8a8a8a;
          cursor: pointer;
        }
        .bf-discount__option input::after {
          content: "";
          display: block;
          inline-size: 100%;
          block-size: 100%;
          border-radius: 50%;
          background: #fdfdfd;
          transform: scale(0.9);
        }
        .bf-discount__option input:checked {
          background: #303030;
          box-shadow: none;
        }
        .bf-discount__option input:checked::after {
          transform: scale(0.5);
        }
        .bf-discount__option input:focus-visible {
          outline: 2px solid #005bd3;
          outline-offset: 2px;
        }
        @media (forced-colors: active) {
          .bf-discount__option input { appearance: auto; }
          .bf-discount__option input::after { display: none; }
        }
      `}</style>
      <fieldset className="bf-discount">
        <legend className="bf-discount__label">
          <s-text>Discount</s-text>
        </legend>
        <div className="bf-discount__options">
          {OPTIONS.map((option) => (
            <label key={option.value} className="bf-discount__option">
              <input
                type="radio"
                name="discountType"
                value={option.value}
                checked={type === option.value}
                onChange={() =>
                  onChange({
                    discountType: option.value,
                    discountValue: option.value === "none" ? "" : value,
                  })
                }
              />
              <s-text>{option.label}</s-text>
            </label>
          ))}
        </div>
      </fieldset>
      {type !== "none" ? (
        <s-number-field
          id="offer-discount-value"
          label={percent ? "Percentage" : "Amount"}
          value={value}
          prefix={percent ? "" : currencySymbol(currencyCode)}
          suffix={percent ? "%" : ""}
          min={percent ? 1 : 0.01}
          max={percent ? 100 : undefined}
          step={percent ? 1 : 0.01}
          error={error}
          onInput={(event) => onChange({ discountValue: fieldValue(event) })}
        />
      ) : null}
    </s-stack>
  );
}
