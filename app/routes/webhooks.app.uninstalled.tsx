import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, session, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  // 1. Delete active session if any
  if (session) {
    await db.session.deleteMany({ where: { shop } });
  }

  // 2. Mark shop as uninstalled and disable its modules
  const shopRecord = await db.shop.findUnique({ where: { domain: shop } });
  if (shopRecord) {
    await db.$transaction([
      db.shop.update({
        where: { id: shopRecord.id },
        data: { uninstalledAt: new Date() },
      }),
      db.moduleConfig.updateMany({
        where: { shopId: shopRecord.id },
        data: { enabled: false },
      }),
    ]);
  }

  return new Response(null, { status: 200 });
};
