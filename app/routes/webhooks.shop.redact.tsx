import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload, topic } = await authenticate.webhook(request);

  console.log(`[Compliance Webhook] Received ${topic} for ${shop}:`, JSON.stringify(payload));

  try {
    await db.session.deleteMany({ where: { shop } });
  } catch (error) {
    console.error(`Error deleting sessions for shop ${shop}:`, error);
  }

  return new Response(null, { status: 200 });
};
