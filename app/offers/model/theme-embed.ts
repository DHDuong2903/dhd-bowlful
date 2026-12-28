function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function themeBlockStatus(
  extensions: unknown,
): Record<"product_page" | "cart_page", boolean> {
  const result = { product_page: false, cart_page: false };
  if (!Array.isArray(extensions)) return result;

  for (const extension of extensions) {
    if (
      !record(extension) ||
      extension.type !== "theme_app_extension" ||
      !Array.isArray(extension.activations)
    ) {
      continue;
    }
    for (const block of extension.activations) {
      if (
        !record(block) ||
        block.handle !== "offers" ||
        block.status !== "active" ||
        !Array.isArray(block.activations)
      ) {
        continue;
      }
      for (const placement of block.activations) {
        if (!record(placement) || typeof placement.target !== "string") {
          continue;
        }
        const match = /^template--(product|cart)(?:[./]|$)/.exec(
          placement.target,
        );
        if (match?.[1] === "product") result.product_page = true;
        if (match?.[1] === "cart") result.cart_page = true;
      }
    }
  }
  return result;
}

export function isActiveOffersEmbed(activation: unknown): boolean {
  if (
    typeof activation !== "object" ||
    activation === null ||
    !("handle" in activation) ||
    !("target" in activation) ||
    !("status" in activation)
  ) {
    return false;
  }

  return (
    activation.handle === "offers-embed" &&
    activation.target === "body" &&
    activation.status === "active"
  );
}
