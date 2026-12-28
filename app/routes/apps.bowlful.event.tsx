import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import {
  authenticateAppProxy,
  proxyShop,
} from "../offers/server/proxy-auth.server";
import {
  readEventInput,
  recordOfferEvent,
} from "../offers/server/offer-serve.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticateAppProxy(request);
  return new Response(null, { status: 405 });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  await authenticateAppProxy(request);
  if (request.method !== "POST") {
    return new Response(null, { status: 405 });
  }

  const shop = proxyShop(request);
  if (!shop) return Response.json({ ok: false }, { status: 400 });

  const result = await recordOfferEvent(shop, await readEventInput(request));
  return Response.json({ ok: result.status === 200 }, { status: result.status });
};
