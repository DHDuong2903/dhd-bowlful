import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { markActiveOffersDirty } from "../offers/server/offer-serve.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop } = await authenticate.webhook(request);
  await markActiveOffersDirty(shop);
  return new Response(null, { status: 200 });
};
