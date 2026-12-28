import type { LoaderFunctionArgs } from "react-router";
import {
  authenticateAppProxy,
  proxyShop,
} from "../offers/server/proxy-auth.server";
import {
  parseProductId,
  parseProductIds,
  serveCartOffer,
  serveOffer,
} from "../offers/server/offer-serve.server";

const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=45",
  "Content-Type": "application/json",
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticateAppProxy(request);

  const shop = proxyShop(request);
  const params = new URL(request.url).searchParams;
  if (!shop) {
    return Response.json(
      { offerId: null },
      { status: 400, headers: CACHE_HEADERS },
    );
  }

  const placement = params.get("placement");
  if (placement === "cart_page" || placement === "cart_drawer") {
    const productIds = parseProductIds(params.get("product_ids"));
    if (productIds.length === 0) {
      return Response.json(
        { offerId: null },
        { status: 400, headers: CACHE_HEADERS },
      );
    }
    const payload = await serveCartOffer(shop, productIds, placement);
    return Response.json(payload, { headers: CACHE_HEADERS });
  }

  const productId = parseProductId(params.get("product_id"));
  if (!productId) {
    return Response.json(
      { offerId: null },
      { status: 400, headers: CACHE_HEADERS },
    );
  }

  const payload = await serveOffer(shop, productId);
  return Response.json(payload, { headers: CACHE_HEADERS });
};
