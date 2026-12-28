import { useEffect, useState } from "react";
import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import {
  useFetcher,
  useLoaderData,
  useNavigate,
  useRouteError,
} from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import {
  listOffers,
  saveOfferPriorities,
  setOfferStatus,
  deleteOffer,
  shopForDomain,
  enumerateForToggle,
} from "../offers/server/offers.server";
import { APP_ERROR } from "../offers/model/offer-form";
import {
  ClosedTable,
  SortableTableRows,
} from "../offers/components/SortableList";
import { fieldChecked, fieldValue } from "../offers/components/field";
import {
  OfferErrorState,
  OfferSkeleton,
  useLeavingPath,
} from "../offers/components/OfferStatus";

const OFFERS_PER_PAGE = 10;

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = await shopForDomain(session.shop);
  return { offers: await listOffers(shop.id) };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const shop = await shopForDomain(session.shop);
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  if (intent === "reorder") {
    const ids = JSON.parse(String(form.get("ids") ?? "[]")) as string[];
    await saveOfferPriorities(shop.id, ids);
    return { ok: true as const };
  }

  if (intent === "delete") {
    const id = String(form.get("id") ?? "");
    try {
      const deleted = await deleteOffer(shop.id, id, admin);
      if (!deleted) return { ok: false as const, error: "Offer not found." };
      return { ok: true as const, deleted: true as const };
    } catch (error) {
      return {
        ok: false as const,
        error:
          error instanceof Error
            ? error.message
            : "The discount couldn't be updated. Try again.",
      };
    }
  }

  if (intent === "toggle") {
    const id = String(form.get("id") ?? "");
    const enabled = form.get("enabled") === "true";
    try {
      if (enabled) {
        const ready = await enumerateForToggle(admin, shop.id, id);
        if (!ready.ok) return ready;
        await setOfferStatus(shop.id, id, "active", admin);
      } else {
        await setOfferStatus(shop.id, id, "inactive", admin);
      }
      return { ok: true as const };
    } catch (error) {
      return {
        ok: false as const,
        error:
          error instanceof Error
            ? error.message
            : "The discount couldn't be updated. Try again.",
      };
    }
  }

  return { ok: false as const, error: "Unknown action." };
};

export default function OffersIndex() {
  const { offers } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const navigate = useNavigate();
  const shopify = useAppBridge();
  const [rows, setRows] = useState(offers);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<
    (typeof offers)[number] | null
  >(null);
  const leavingPath = useLeavingPath();

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredRows = rows.filter((offer) => {
    const matchesName = offer.name.toLowerCase().includes(normalizedQuery);
    const matchesStatus =
      statusFilter === "all" || offer.status === statusFilter;
    return matchesName && matchesStatus;
  });
  const pageCount = Math.max(
    1,
    Math.ceil(filteredRows.length / OFFERS_PER_PAGE),
  );
  const currentPage = Math.min(page, pageCount - 1);
  const pageRows = filteredRows.slice(
    currentPage * OFFERS_PER_PAGE,
    (currentPage + 1) * OFFERS_PER_PAGE,
  );

  useEffect(() => {
    setRows(offers);
  }, [offers]);

  useEffect(() => {
    if (page !== currentPage) setPage(currentPage);
  }, [page, currentPage]);

  useEffect(() => {
    if (fetcher.data && "ok" in fetcher.data && fetcher.data.ok) {
      shopify.toast.show(
        "deleted" in fetcher.data && fetcher.data.deleted ? "Deleted" : "Saved",
      );
    }
  }, [fetcher.data, shopify]);

  function persist(next: typeof rows) {
    setRows(next);
    fetcher.submit(
      { intent: "reorder", ids: JSON.stringify(next.map((offer) => offer.id)) },
      { method: "post" },
    );
  }

  function persistPageOrder(nextPageRows: typeof rows) {
    const pageIds = new Set(pageRows.map((offer) => offer.id));
    const positions = rows.reduce<number[]>((indices, offer, index) => {
      if (pageIds.has(offer.id)) indices.push(index);
      return indices;
    }, []);
    const next = rows.slice();
    positions.forEach((position, index) => {
      next[position] = nextPageRows[index];
    });
    persist(next);
  }

  return (
    <s-page heading="Offers">
      <s-button
        slot="primary-action"
        variant="primary"
        loading={leavingPath === "/app/offers/new"}
        onClick={() => navigate("/app/offers/new")}
      >
        Create offer
      </s-button>

      {fetcher.data && "ok" in fetcher.data && !fetcher.data.ok ? (
        <s-banner tone="critical">
          {"error" in fetcher.data ? fetcher.data.error : APP_ERROR}
        </s-banner>
      ) : null}

      {rows.length === 0 ? (
        <s-section>
          <s-stack direction="block" gap="small">
            <s-heading>Show the right products at the right moment</s-heading>
            <s-paragraph>
              Create your first offer. It takes about 5 minutes.
            </s-paragraph>
            <s-button
              variant="primary"
              loading={leavingPath === "/app/offers/new"}
              onClick={() => navigate("/app/offers/new")}
            >
              Create offer
            </s-button>
          </s-stack>
        </s-section>
      ) : (
        <s-section>
          <style>{`
            .offer-name-link {
              color: inherit;
              text-decoration: none;
              cursor: pointer;
            }
            .offer-name-link:hover,
            .offer-name-link:focus-visible {
              text-decoration: underline;
            }
            .offer-pagination s-button {
              --p-border-radius-200: 50%;
            }
          `}</style>
          <s-stack direction="block" gap="base">
            <s-paragraph>
              If several offers match a product, the first one wins.
            </s-paragraph>
            <s-stack direction="block" gap="base">
              <s-box inlineSize="100%">
                <s-search-field
                  label="Search offers"
                  labelAccessibilityVisibility="exclusive"
                  placeholder="Search by offer name"
                  value={searchQuery}
                  onInput={(event) => {
                    setSearchQuery(fieldValue(event));
                    setPage(0);
                  }}
                />
              </s-box>
              <s-button-group
                accessibilityLabel="Filter by offer status"
                gap="none"
              >
                {[
                  { label: "All", value: "all" },
                  { label: "Active", value: "active" },
                  { label: "Inactive", value: "inactive" },
                ].map(({ label, value }) => (
                  <s-button
                    key={value}
                    slot="secondary-actions"
                    variant="secondary"
                    icon={statusFilter === value ? "check" : undefined}
                    onClick={() => {
                      setStatusFilter(value);
                      setPage(0);
                    }}
                  >
                    {label}
                  </s-button>
                ))}
              </s-button-group>
            </s-stack>
            {filteredRows.length === 0 ? (
              <s-stack direction="block" gap="base">
                <s-paragraph>
                  No offers match your search or filters.
                </s-paragraph>
                <s-button
                  variant="tertiary"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("all");
                    setPage(0);
                  }}
                >
                  Clear search and filters
                </s-button>
              </s-stack>
            ) : (
              <s-stack direction="block" gap="base">
                <ClosedTable>
                  <s-table variant="auto">
                    <s-table-header-row>
                      <s-table-header listSlot="kicker"> </s-table-header>
                      <s-table-header listSlot="secondary">
                        Status
                      </s-table-header>
                      <s-table-header listSlot="primary">Name</s-table-header>
                      <s-table-header>When viewing → Recommends</s-table-header>
                      <s-table-header>Type</s-table-header>
                      <s-table-header>Views</s-table-header>
                      <s-table-header>Added</s-table-header>
                      <s-table-header listSlot="inline">Actions</s-table-header>
                    </s-table-header-row>
                    <s-table-body>
                      <SortableTableRows
                        items={pageRows}
                        onChange={persistPageOrder}
                        renderCells={(offer) => (
                          <>
                            <s-table-cell>
                              <s-switch
                                label={
                                  offer.status === "active"
                                    ? "Active"
                                    : "Inactive"
                                }
                                labelAccessibilityVisibility="exclusive"
                                checked={offer.status === "active"}
                                onChange={(event) => {
                                  const checked = fieldChecked(event);
                                  fetcher.submit(
                                    {
                                      intent: "toggle",
                                      id: offer.id,
                                      enabled: checked ? "true" : "false",
                                    },
                                    { method: "post" },
                                  );
                                }}
                              />
                            </s-table-cell>
                            <s-table-cell>
                              <s-stack
                                direction="inline"
                                gap="small"
                                alignItems="center"
                              >
                                <a
                                  className="offer-name-link"
                                  href={`/app/offers/${offer.id}`}
                                  onClick={(event) => {
                                    event.preventDefault();
                                    navigate(`/app/offers/${offer.id}`);
                                  }}
                                >
                                  {offer.name}
                                </a>
                                {leavingPath === `/app/offers/${offer.id}` ? (
                                  <s-spinner accessibilityLabel="Loading" />
                                ) : null}
                                {offer.needsAttention ? (
                                  <s-badge tone="warning">
                                    Needs attention
                                  </s-badge>
                                ) : null}
                              </s-stack>
                            </s-table-cell>
                            <s-table-cell>
                              {offer.triggerSummary} → {offer.recommendSummary}
                            </s-table-cell>
                            <s-table-cell>Cross-sell</s-table-cell>
                            <s-table-cell>
                              {offer.views.toLocaleString("en-US")}
                            </s-table-cell>
                            <s-table-cell>
                              {offer.added.toLocaleString("en-US")}
                            </s-table-cell>
                            <s-table-cell>
                              <s-button
                                icon="delete"
                                tone="critical"
                                variant="tertiary"
                                accessibilityLabel={`Delete ${offer.name}`}
                                commandFor="delete-offer-modal"
                                command="--show"
                                onClick={() => setPendingDelete(offer)}
                              />
                            </s-table-cell>
                          </>
                        )}
                      />
                    </s-table-body>
                  </s-table>
                </ClosedTable>
                {pageCount > 1 ? (
                  <div className="offer-pagination">
                    <s-stack
                      direction="inline"
                      gap="small"
                      justifyContent="center"
                    >
                      <s-button
                        variant="secondary"
                        icon="chevron-left"
                        accessibilityLabel="Previous page"
                        disabled={currentPage === 0}
                        onClick={() =>
                          setPage((current) => Math.max(0, current - 1))
                        }
                      />
                      <s-button
                        variant="secondary"
                        icon="chevron-right"
                        accessibilityLabel="Next page"
                        disabled={currentPage >= pageCount - 1}
                        onClick={() =>
                          setPage((current) =>
                            Math.min(pageCount - 1, current + 1),
                          )
                        }
                      />
                    </s-stack>
                  </div>
                ) : null}
              </s-stack>
            )}
          </s-stack>
        </s-section>
      )}

      <s-modal
        id="delete-offer-modal"
        heading="Delete offer?"
        size="small"
        onAfterHide={() => setPendingDelete(null)}
      >
        {pendingDelete ? (
          <s-stack direction="block" gap="base">
            <s-paragraph>
              Delete {pendingDelete.name}? This action can&apos;t be undone.
            </s-paragraph>
          </s-stack>
        ) : null}
        <s-button
          slot="secondary-actions"
          variant="secondary"
          commandFor="delete-offer-modal"
          command="--hide"
          onClick={() => setPendingDelete(null)}
        >
          Cancel
        </s-button>
        <s-button
          slot="primary-action"
          variant="primary"
          tone="critical"
          commandFor="delete-offer-modal"
          command="--hide"
          onClick={() => {
            if (!pendingDelete) return;
            const offer = pendingDelete;
            setRows((current) => current.filter((row) => row.id !== offer.id));
            fetcher.submit(
              { intent: "delete", id: offer.id },
              { method: "post" },
            );
            setPendingDelete(null);
          }}
        >
          Delete
        </s-button>
      </s-modal>
    </s-page>
  );
}

export function HydrateFallback() {
  return <OfferSkeleton heading="Offers" />;
}

export function ErrorBoundary() {
  useRouteError();
  return <OfferErrorState />;
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
