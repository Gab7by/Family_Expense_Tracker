import type { ExpenseFilter, IncomeFilter } from "../data";
import { first, historyType, parseHistoryParams, parseIncomeHistoryParams, type SearchParams } from "../history-params";
import { isValidISODate, longDate, monthKey, monthLongLabel, rangeLabel, todayInAccra } from "../periods";
import { parseReportParams } from "../report-params";
import type { DateRange, ISODate } from "../types";

export type ExportScope = "report" | "history" | "all";

export type ExportParams = {
  scope: ExportScope;
  range: DateRange | null;
  /** "income" only for the History income tab, whose file holds income alone. */
  kind: "expense" | "income";
  filter: ExpenseFilter;
  incomeFilter: IncomeFilter;
  title: string;
  filenameBase: string;
};

/** A download link with a date that isn't a real day. The route answers 400. */
export class ExportParamError extends Error {}

function checkDates(sp: SearchParams, keys: string[]) {
  for (const k of keys) {
    const v = first(sp[k]);
    if (v !== undefined && v !== "" && !isValidISODate(v)) throw new ExportParamError(`"${v}" is not a valid date. Use yyyy-mm-dd.`);
  }
}

// parseHistoryParams widens a one-sided range to these sentinels.
const OPEN_FROM = "0001-01-01";
const OPEN_TO = "9999-12-31";

function historyTitle(range: DateRange | null, label = "History"): string {
  if (!range) return `${label}, all dates`;
  if (range.from === OPEN_FROM) return `${label}, up to ${longDate(range.to)}`;
  if (range.to === OPEN_TO) return `${label}, from ${longDate(range.from)}`;
  return `${label}, ${rangeLabel(range)}`;
}

/**
 * Download query to what to export. Reports params by default (?view=&date=&from=&to=),
 * History filters with source=history, or everything with scope=all.
 */
export function exportParams(sp: SearchParams, today: ISODate = todayInAccra()): ExportParams {
  if (first(sp.scope) === "all") {
    return { scope: "all", kind: "expense", range: null, filter: {}, incomeFilter: {}, title: "Full backup", filenameBase: `backup-${today}` };
  }

  if (first(sp.source) === "history") {
    checkDates(sp, ["from", "to"]);
    if (historyType(sp) === "income") {
      const incomeFilter = parseIncomeHistoryParams(sp);
      delete incomeFilter.limit;
      const range = incomeFilter.range ?? null;
      return {
        scope: "history",
        kind: "income",
        range,
        filter: {},
        incomeFilter,
        title: historyTitle(range, "Income history"),
        filenameBase: `income-history-${today}`,
      };
    }
    const filter = parseHistoryParams(sp);
    delete filter.limit;
    const range = filter.range ?? null;
    return { scope: "history", kind: "expense", range, filter, incomeFilter: {}, title: historyTitle(range), filenameBase: `history-${today}` };
  }

  checkDates(sp, ["date", "from", "to"]);
  const { view, range } = parseReportParams(sp, today);
  const base = { scope: "report" as const, kind: "expense" as const, range, filter: { range }, incomeFilter: { range } };
  if (view === "day") return { ...base, title: longDate(range.from), filenameBase: `day-${range.from}` };
  if (view === "week") return { ...base, title: rangeLabel(range), filenameBase: `week-${range.from}` };
  if (view === "month") return { ...base, title: monthLongLabel(range.from), filenameBase: `month-${monthKey(range.from)}` };
  return { ...base, title: rangeLabel(range), filenameBase: `${range.from}-to-${range.to}` };
}
