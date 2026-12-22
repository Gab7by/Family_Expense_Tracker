import type { ExpenseFilter, IncomeFilter } from "./data";
import { isUuid } from "./ids";
import { isValidISODate } from "./periods";

/** Most rows the History page shows at once. */
export const HISTORY_LIMIT = 500;

export type SearchParams = Record<string, string | string[] | undefined>;

export const first = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

/** History URL (?q=&category=&member=&from=&to=) to a database filter. Invalid values are ignored. */
export function parseHistoryParams(sp: SearchParams): ExpenseFilter {
  const filter: ExpenseFilter = {};
  const q = first(sp.q)?.trim();
  if (q) filter.search = q.slice(0, 100);
  const category = first(sp.category);
  if (isUuid(category)) filter.categoryId = category;
  const member = first(sp.member);
  if (isUuid(member)) filter.memberId = member;
  const fromRaw = first(sp.from);
  const toRaw = first(sp.to);
  const from = fromRaw && isValidISODate(fromRaw) ? fromRaw : undefined;
  const to = toRaw && isValidISODate(toRaw) ? toRaw : undefined;
  if (from || to) {
    const a = from ?? "0001-01-01";
    const b = to ?? "9999-12-31";
    filter.range = a <= b ? { from: a, to: b } : { from: b, to: a };
  }
  filter.limit = HISTORY_LIMIT;
  return filter;
}

export type HistoryType = "expense" | "income";

/** Which History tab: ?type=income shows income, anything else shows expenses. */
export function historyType(sp: SearchParams): HistoryType {
  return first(sp.type) === "income" ? "income" : "expense";
}

/** The Income tab uses the same boxes; its "category" box holds an income source. */
export function parseIncomeHistoryParams(sp: SearchParams): IncomeFilter {
  const { categoryId, ...rest } = parseHistoryParams(sp);
  return categoryId ? { ...rest, sourceId: categoryId } : rest;
}
