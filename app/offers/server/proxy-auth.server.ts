import { authenticate } from "../../shopify.server";

export async function authenticateAppProxy(request: Request) {
  try {
    return await authenticate.public.appProxy(request);
  } catch (error) {
    if (error instanceof Response && error.status === 400) {
      throw new Response(null, { status: 401 });
    }
    throw error;
  }
}

export function proxyShop(request: Request): string | null {
  const shop = new URL(request.url).searchParams.get("shop");
  return shop?.trim() || null;
}
