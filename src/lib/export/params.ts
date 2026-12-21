import type { ExpenseFilter } from "../data";
import { first, parseHistoryParams, type SearchParams } from "../history-params";
import { isValidISODate, longDate, monthKey, monthLongLabel, rangeLabel, todayInAccra } from "../periods";
import { parseReportParams } from "../report-params";
import type { DateRange, ISODate } from "../types";

export type ExportScope = "report" | "history" | "all";

export type ExportParams = {
  scope: ExportScope;
  range: DateRange | null;
  filter: ExpenseFilter;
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

function historyTitle(range: DateRange | null): string {
  if (!range) return "History, all dates";
  if (range.from === OPEN_FROM) return `History, up to ${longDate(range.to)}`;
  if (range.to === OPEN_TO) return `History, from ${longDate(range.from)}`;
  return `History, ${rangeLabel(range)}`;
}

/**
 * Download query to what to export. Reports params by default (?view=&date=&from=&to=),
 * History filters with source=history, or everything with scope=all.
 */
export function exportParams(sp: SearchParams, today: ISODate = todayInAccra()): ExportParams {
  if (first(sp.scope) === "all") {
    return { scope: "all", range: null, filter: {}, title: "Full backup", filenameBase: `backup-${today}` };
  }

  if (first(sp.source) === "history") {
    checkDates(sp, ["from", "to"]);
    const filter = parseHistoryParams(sp);
    delete filter.limit;
    const range = filter.range ?? null;
    return { scope: "history", range, filter, title: historyTitle(range), filenameBase: `history-${today}` };
  }

  checkDates(sp, ["date", "from", "to"]);
  const { view, range } = parseReportParams(sp, today);
  const filter: ExpenseFilter = { range };
  if (view === "day") return { scope: "report", range, filter, title: longDate(range.from), filenameBase: `day-${range.from}` };
  if (view === "week") return { scope: "report", range, filter, title: rangeLabel(range), filenameBase: `week-${range.from}` };
  if (view === "month") return { scope: "report", range, filter, title: monthLongLabel(range.from), filenameBase: `month-${monthKey(range.from)}` };
  return { scope: "report", range, filter, title: rangeLabel(range), filenameBase: `${range.from}-to-${range.to}` };
}
