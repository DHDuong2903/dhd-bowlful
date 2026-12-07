import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";

/**
 * Compliance webhook: `customers/redact`.
 *
 * Shopify sends this when a merchant is legally required to delete a specific
 * customer's personal data. The app must respond within 30 days.
 *
 * Bowlful does not store customer PII in the MVP (no customer profiles, no
 * orders, no checkout data yet), so there is nothing to delete. The handler
 * exists (and is authenticated) so the app passes Shopify's privacy compliance
 * checks, and so there is a single place to implement data deletion once
 * customer-facing modules ship.
 *
 * `authenticate.webhook(request)` validates the HMAC signature and throws a
 * 401 Response when the signature is invalid.
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload, topic } = await authenticate.webhook(request);

  const customerId =
    (payload as { customer?: { id?: number } })?.customer?.id ?? null;

  console.log(
    `[Compliance Webhook] Received ${topic} for ${shop}. Customer id: ${customerId}.`,
  );

  // No customer PII is stored by the app yet, so there is nothing to delete.
  // TODO(T2.6): once `pet_profile` / `reorder` ship and we store customer
  // data, delete the matching records here.

  return new Response(null, { status: 200 });
};
