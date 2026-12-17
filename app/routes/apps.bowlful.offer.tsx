import type { LoaderFunctionArgs } from "react-router";
import {
  authenticateAppProxy,
  proxyShop,
} from "../offers/server/proxy-auth.server";
import {
  parseProductId,
  serveOffer,
} from "../offers/server/offer-serve.server";

const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=45",
  "Content-Type": "application/json",
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticateAppProxy(request);

  const shop = proxyShop(request);
  const productId = parseProductId(
    new URL(request.url).searchParams.get("product_id"),
  );
  if (!shop || !productId) {
    return Response.json(
      { offerId: null },
      { status: 400, headers: CACHE_HEADERS },
    );
  }

  const payload = await serveOffer(shop, productId);
  return Response.json(payload, { headers: CACHE_HEADERS });
};
