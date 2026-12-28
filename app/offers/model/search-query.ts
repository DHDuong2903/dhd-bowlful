export type SearchRule = {
  field: "tag" | "product_type" | "vendor" | "title" | "collection";
  op: "is" | "has_word";
  value: string;
};

export type SearchMatch = "all" | "any";

export type GroupedSearchRule = {
  field: SearchRule["field"];
  values: string[];
};

const SALE_FILTER = "status:active AND published_status:published";

export function escapeSearchValue(value: string): string {
  const withoutControls = Array.from(value)
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join("");
  return withoutControls
    .slice(0, 100)
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"');
}

export function numericResourceId(value: string): string | null {
  const trimmed = value.trim();
  const gid = trimmed.match(/\/(\d+)\s*$/);
  if (gid) return gid[1];
  if (/^\d+$/.test(trimmed)) return trimmed;
  return null;
}

export function buildCollectionSearchQuery(
  collectionIds: string[],
): string | null {
  const ids = [
    ...new Set(
      collectionIds
        .map(numericResourceId)
        .filter((id): id is string => id !== null),
    ),
  ];
  if (ids.length === 0) return null;

  const clauses = ids.map((id) => `collection_id:${id}`);
  const collectionFilter =
    clauses.length > 1 ? `(${clauses.join(" OR ")})` : (clauses[0] ?? "");
  if (!collectionFilter) return null;
  return `${collectionFilter} AND ${SALE_FILTER}`;
}

function ruleClause(rule: SearchRule): string {
  if (rule.field === "collection") {
    const id = numericResourceId(rule.value);
    return `collection_id:${id ?? "0"}`;
  }

  const quoted = `"${escapeSearchValue(rule.value)}"`;
  if (rule.field === "title") return `title:${quoted}`;
  return `${rule.field}:${quoted}`;
}

export function buildSearchQuery(
  rules: SearchRule[],
  match: SearchMatch,
): string {
  const clauses = rules.map(ruleClause);
  const joiner = match === "any" ? " OR " : " AND ";
  const body =
    clauses.length > 1 ? `(${clauses.join(joiner)})` : (clauses[0] ?? "");
  return body ? `${body} AND ${SALE_FILTER}` : SALE_FILTER;
}

export function buildGroupedSearchQuery(
  groups: GroupedSearchRule[],
  match: SearchMatch,
): string {
  const clauses = groups
    .map((group) => {
      const values = [
        ...new Set(group.values.map((value) => value.trim()).filter(Boolean)),
      ];
      const valueClauses = values.map((value) =>
        ruleClause({
          field: group.field,
          op: group.field === "title" ? "has_word" : "is",
          value,
        }),
      );
      if (valueClauses.length > 1) return `(${valueClauses.join(" OR ")})`;
      return valueClauses[0] ?? "";
    })
    .filter(Boolean);

  const joiner = match === "any" ? " OR " : " AND ";
  const body =
    clauses.length > 1 ? `(${clauses.join(joiner)})` : (clauses[0] ?? "");
  return body ? `${body} AND ${SALE_FILTER}` : SALE_FILTER;
}
