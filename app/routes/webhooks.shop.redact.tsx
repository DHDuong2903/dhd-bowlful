import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { handleShopRedact } from "../compliance.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload, topic } = await authenticate.webhook(request);

  console.log(
    `[Compliance Webhook] Received ${topic} for ${shop}:`,
    JSON.stringify(payload),
  );

  await handleShopRedact(shop);

  return new Response(null, { status: 200 });
};
