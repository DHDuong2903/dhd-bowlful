import db from "../../db.server";
import type { AdminGraphql } from "../engine/selector-engine";
import {
  DISCOUNT_METAFIELD_KEYS,
  normalizeDiscountValue,
  packDiscountMetafields,
  parseDiscountType,
  type DiscountOfferConfig,
} from "../model/offer-discount";

const DISCOUNT_TITLE = "Bowlful upsell";
const FUNCTION_HANDLE = "bowlful-discount";

export const DISCOUNT_SYNC_ERROR =
  "Offer saved, but the discount couldn't be updated. Try again.";
export const DISCOUNT_SIZE_ERROR =
  "This discount covers too many products. Narrow the Recommend list.";

type DiscountNode = {
  id: string;
  title: string;
  status: string;
};

export async function syncShopDiscount(admin: AdminGraphql, shopId: string) {
  const offers = await db.offer.findMany({
    where: { shopId, status: "active" },
    include: { members: true },
  });

  const configs: DiscountOfferConfig[] = [];
  for (const offer of offers) {
    const type = parseDiscountType(offer.discountType);
    const value = normalizeDiscountValue(type, offer.discountValue);
    if ((type !== "percent" && type !== "amount") || !value) continue;
    const ids = offer.members
      .filter((member) => member.side === "recommend")
      .map((member) => member.productId);
    if (ids.length === 0) continue;
    configs.push({ id: offer.id, type, value, ids });
  }

  await rememberShopCurrency(admin, shopId);

  const existing = await findUpsellDiscount(admin);
  if (configs.length === 0) {
    if (existing && existing.status === "ACTIVE") {
      await mutate(admin, DEACTIVATE, { id: existing.id });
    }
    return;
  }

  let metafields;
  try {
    metafields = packDiscountMetafields(configs).map((value, index) => ({
      namespace: "$app",
      key: DISCOUNT_METAFIELD_KEYS[index],
      type: "json",
      value,
    }));
  } catch {
    throw new Error(DISCOUNT_SIZE_ERROR);
  }

  if (!existing) {
    const created = await mutate(admin, CREATE, {
      discount: {
        title: DISCOUNT_TITLE,
        functionHandle: FUNCTION_HANDLE,
        discountClasses: ["PRODUCT"],
        startsAt: new Date().toISOString(),
        metafields,
      },
    });
    const errors = created.discountAutomaticAppCreate?.userErrors ?? [];
    if (errors.length > 0) {
      throw new Error(errors[0]?.message || DISCOUNT_SYNC_ERROR);
    }
    return;
  }

  const updated = await mutate(admin, UPDATE, {
    id: existing.id,
    discount: { metafields },
  });
  const errors = updated.discountAutomaticAppUpdate?.userErrors ?? [];
  if (errors.length > 0) {
    throw new Error(errors[0]?.message || DISCOUNT_SYNC_ERROR);
  }
  if (existing.status !== "ACTIVE") {
    await mutate(admin, ACTIVATE, { id: existing.id });
  }
}

export async function loadShopCurrency(
  admin: AdminGraphql,
): Promise<string | null> {
  const response = await admin.graphql(`#graphql
    query BowlfulShopCurrency {
      shop { currencyCode }
    }`);
  const payload = (await response.json()) as {
    data?: { shop?: { currencyCode?: string | null } | null };
  };
  return payload.data?.shop?.currencyCode ?? null;
}

async function rememberShopCurrency(admin: AdminGraphql, shopId: string) {
  const currencyCode = await loadShopCurrency(admin);
  if (!currencyCode) return;
  await db.shop.update({
    where: { id: shopId },
    data: { currencyCode },
  });
}

async function findUpsellDiscount(
  admin: AdminGraphql,
): Promise<DiscountNode | null> {
  const response = await admin.graphql(`#graphql
    query BowlfulDiscountNodes {
      discountNodes(first: 50, reverse: true) {
        nodes {
          id
          discount {
            __typename
            ... on DiscountAutomaticApp {
              title
              status
            }
          }
        }
      }
    }`);
  const payload = (await response.json()) as {
    data?: {
      discountNodes?: {
        nodes?: Array<{
          id: string;
          discount?: {
            __typename?: string;
            title?: string;
            status?: string;
          } | null;
        }>;
      };
    };
    errors?: Array<{ message?: string }>;
  };
  if (payload.errors?.length) {
    throw new Error(payload.errors[0]?.message || DISCOUNT_SYNC_ERROR);
  }
  const match = (payload.data?.discountNodes?.nodes ?? []).find(
    (node) =>
      node.discount?.__typename === "DiscountAutomaticApp" &&
      node.discount.title === DISCOUNT_TITLE,
  );
  if (!match?.discount?.title || !match.discount.status) return null;
  return {
    id: match.id,
    title: match.discount.title,
    status: match.discount.status,
  };
}

async function mutate(
  admin: AdminGraphql,
  query: string,
  variables: Record<string, unknown>,
) {
  const response = await admin.graphql(query, { variables });
  const payload = (await response.json()) as {
    data?: Record<string, unknown>;
    errors?: Array<{ message?: string }>;
  };
  if (payload.errors?.length) {
    throw new Error(payload.errors[0]?.message || DISCOUNT_SYNC_ERROR);
  }
  return (payload.data ?? {}) as {
    discountAutomaticAppCreate?: {
      userErrors?: Array<{ message?: string }>;
    };
    discountAutomaticAppUpdate?: {
      userErrors?: Array<{ message?: string }>;
    };
  };
}

const CREATE = `#graphql
  mutation BowlfulDiscountCreate($discount: DiscountAutomaticAppInput!) {
    discountAutomaticAppCreate(automaticAppDiscount: $discount) {
      userErrors { field message }
      automaticAppDiscount { discountId }
    }
  }`;

const UPDATE = `#graphql
  mutation BowlfulDiscountUpdate($id: ID!, $discount: DiscountAutomaticAppInput!) {
    discountAutomaticAppUpdate(id: $id, automaticAppDiscount: $discount) {
      userErrors { field message }
      automaticAppDiscount { discountId }
    }
  }`;

const DEACTIVATE = `#graphql
  mutation BowlfulDiscountDeactivate($id: ID!) {
    discountAutomaticDeactivate(id: $id) {
      userErrors { field message }
    }
  }`;

const ACTIVATE = `#graphql
  mutation BowlfulDiscountActivate($id: ID!) {
    discountAutomaticActivate(id: $id) {
      userErrors { field message }
    }
  }`;
