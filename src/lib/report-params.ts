import { first, type SearchParams } from "./history-params";
import { isValidISODate, periodRange } from "./periods";
import type { DateRange, ISODate } from "./types";

export type ReportView = "day" | "week" | "month" | "custom";
export type ReportParams = { view: ReportView; date: ISODate; range: DateRange };

const VIEWS: ReportView[] = ["day", "week", "month", "custom"];

/** Reports URL (?view=&date=&from=&to=) to a concrete period. Bad values fall back to this month. */
export function parseReportParams(sp: SearchParams, today: ISODate): ReportParams {
  const rawView = first(sp.view);
  const view: ReportView = VIEWS.includes(rawView as ReportView) ? (rawView as ReportView) : "month";
  const rawDate = first(sp.date);
  const date = rawDate && isValidISODate(rawDate) ? rawDate : today;

  if (view === "custom") {
    const from = first(sp.from);
    const to = first(sp.to);
    if (from && to && isValidISODate(from) && isValidISODate(to)) {
      return { view, date, range: from <= to ? { from, to } : { from: to, to: from } };
    }
    return { view, date, range: periodRange("month", today) };
  }
  return { view, date, range: periodRange(view, date) };
}
