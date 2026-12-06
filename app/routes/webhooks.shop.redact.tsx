import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload, topic } = await authenticate.webhook(request);

  console.log(`[Compliance Webhook] Received ${topic} for ${shop}:`, JSON.stringify(payload));

  // Handle shop/redact:
  // Triggered 48 hours after an app is uninstalled.
  // CRITICAL GUARD: If merchant reinstalled within these 48 hours (uninstalledAt is null),
  // DO NOT delete their active shop data!
  try {
    const existingShop = await db.shop.findUnique({
      where: { domain: shop },
    });

    // If shop does not exist or has already been deleted, nothing to do (Idempotent)
    if (!existingShop) {
      console.log(`Shop ${shop} does not exist or was already redacted.`);
      return new Response(null, { status: 200 });
    }

    // If shop has reinstalled (uninstalledAt is null), skip redaction to avoid deleting new data
    if (existingShop.uninstalledAt === null) {
      console.warn(`Shop ${shop} was reinstalled. Skipping redaction to protect active store.`);
      return new Response(null, { status: 200 });
    }

    // Safe to redact: shop is confirmed uninstalled
    await db.$transaction(async (tx) => {
      await tx.session.deleteMany({ where: { shop } });
      await tx.shop.deleteMany({ where: { domain: shop } });
    });

    console.log(`Successfully redacted data for shop ${shop}.`);
  } catch (error) {
    console.error(`Error redacting data for shop ${shop}:`, error);
  }

  return new Response(null, { status: 200 });
};
