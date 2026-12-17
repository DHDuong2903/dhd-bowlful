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
