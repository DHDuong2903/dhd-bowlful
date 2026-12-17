import type { ReactNode } from "react";

export function OfferBlock({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <s-section padding="base">
      <s-stack direction="block" gap="small-100">
        <s-heading fontSize="large">{title}</s-heading>
        <s-stack direction="block" gap="small-200">
          {children}
        </s-stack>
      </s-stack>
    </s-section>
  );
}
