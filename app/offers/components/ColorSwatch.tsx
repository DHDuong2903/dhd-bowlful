import { useEffect, useState } from "react";
import { normalizeHex } from "../model/offer-style";

export function ColorSwatch({
  id,
  label,
  value,
  defaultValue,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  defaultValue: string;
  onChange: (value: string) => void;
}) {
  const displayed = value || defaultValue;
  const [hex, setHex] = useState(displayed);

  useEffect(() => {
    setHex(displayed);
  }, [displayed]);

  const apply = (next: string) => {
    const normalized = normalizeHex(next);
    if (!normalized) return;
    setHex(normalized);
    onChange(normalized === defaultValue ? "" : normalized);
  };

  return (
    <>
      <s-button
        variant="tertiary"
        commandFor={id}
        accessibilityLabel={label}
      >
        <span
          className="bf-swatch"
          style={{ background: displayed }}
          aria-hidden="true"
        />
      </s-button>
      <s-popover id={id}>
        <s-box padding="base">
          <s-stack direction="block" gap="small">
            <s-color-picker
              value={displayed}
              onChange={(event: { currentTarget: { value: string } }) =>
                apply(event.currentTarget.value)
              }
            />
            <s-text-field
              label="Hex"
              labelAccessibilityVisibility="exclusive"
              value={hex}
              onInput={(event: { currentTarget: { value: string } }) => {
                const next = event.currentTarget.value;
                setHex(next);
                const normalized = normalizeHex(next);
                if (normalized) {
                  onChange(normalized === defaultValue ? "" : normalized);
                }
              }}
            />
          </s-stack>
        </s-box>
      </s-popover>
    </>
  );
}
