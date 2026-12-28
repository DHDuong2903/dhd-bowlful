import type { ReactNode } from "react";

export function OfferBlock({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <s-section padding="base">
      <s-stack direction="block" gap="small-100">
        <s-stack
          direction="inline"
          gap="small"
          justifyContent="space-between"
          alignItems="center"
        >
          <s-heading fontSize="large">{title}</s-heading>
          {action}
        </s-stack>
        <s-stack direction="block" gap="small-200">
          {children}
        </s-stack>
      </s-stack>
    </s-section>
  );
}
