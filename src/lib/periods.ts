import type { DateRange, ISODate, PeriodKind } from "./types";

/**
 * All calendar logic for the app. "Today" is always taken in Africa/Accra.
 * Calendar arithmetic is done on plain yyyy-MM-dd strings via UTC dates, so
 * the server's or browser's own timezone can never shift a day.
 */
export const TZ = "Africa/Accra";

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const accraFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The Accra calendar day of an instant. */
export function toAccraDate(instant: Date): ISODate {
  return accraFormatter.format(instant); // en-CA formats as yyyy-MM-dd
}

/** Today's date in Accra. */
export function todayInAccra(now: Date = new Date()): ISODate {
  return toAccraDate(now);
}

function parse(date: ISODate): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fmt(d: Date): ISODate {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${String(y).padStart(4, "0")}-${m}-${day}`;
}

export function isValidISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return fmt(parse(s)) === s;
}

export function addDays(date: ISODate, n: number): ISODate {
  const d = parse(date);
  d.setUTCDate(d.getUTCDate() + n);
  return fmt(d);
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

/** Same day n months away, clamped to the month's last day. */
export function addMonths(date: ISODate, n: number): ISODate {
  const d = parse(date);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const day = Math.min(d.getUTCDate(), daysInMonth(target.getUTCFullYear(), target.getUTCMonth()));
  target.setUTCDate(day);
  return fmt(target);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(date: ISODate): number {
  return parse(date).getUTCDay();
}

function weekStart(date: ISODate): ISODate {
  const offset = (weekday(date) + 6) % 7; // Monday = 0
  return addDays(date, -offset);
}

function monthStart(date: ISODate): ISODate {
  return `${date.slice(0, 7)}-01`;
}

export function monthKey(date: ISODate): string {
  return date.slice(0, 7);
}

export function periodRange(kind: PeriodKind, date: ISODate): DateRange {
  if (kind === "day") return { from: date, to: date };
  if (kind === "week") {
    const from = weekStart(date);
    return { from, to: addDays(from, 6) };
  }
  const from = monthStart(date);
  const d = parse(from);
  return { from, to: `${date.slice(0, 7)}-${String(daysInMonth(d.getUTCFullYear(), d.getUTCMonth())).padStart(2, "0")}` };
}

/** Anchor date (day itself, Monday of the week, 1st of the month) of the period `step` periods away. */
export function shiftPeriod(kind: PeriodKind, date: ISODate, step: number): ISODate {
  if (kind === "day") return addDays(date, step);
  if (kind === "week") return addDays(weekStart(date), step * 7);
  return addMonths(monthStart(date), step);
}

export function daysInRange(r: DateRange): ISODate[] {
  const out: ISODate[] = [];
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) out.push(d);
  return out;
}

function parts(date: ISODate) {
  const d = parse(date);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), day: d.getUTCDate(), wd: d.getUTCDay() };
}

/** "21 Dec" */
export function shortDate(date: ISODate): string {
  const p = parts(date);
  return `${p.day} ${MONTHS_SHORT[p.m]}`;
}

/** "Mon 21 Dec 2026" */
export function longDate(date: ISODate): string {
  const p = parts(date);
  return `${WEEKDAYS_SHORT[p.wd]} ${p.day} ${MONTHS_SHORT[p.m]} ${p.y}`;
}

export function weekdayShort(date: ISODate): string {
  return WEEKDAYS_SHORT[weekday(date)];
}

export function monthShortLabel(date: ISODate): string {
  return MONTHS_SHORT[parts(date).m];
}

export function monthLongLabel(date: ISODate): string {
  const p = parts(date);
  return `${MONTHS_LONG[p.m]} ${p.y}`;
}

/** Range label: "21–27 Dec 2026", "30 Nov – 6 Dec 2026", "28 Dec 2026 – 3 Jan 2027". */
export function rangeLabel(r: DateRange): string {
  const a = parts(r.from);
  const b = parts(r.to);
  if (r.from === r.to) return longDate(r.from);
  if (a.y !== b.y) return `${a.day} ${MONTHS_SHORT[a.m]} ${a.y} – ${b.day} ${MONTHS_SHORT[b.m]} ${b.y}`;
  if (a.m !== b.m) return `${a.day} ${MONTHS_SHORT[a.m]} – ${b.day} ${MONTHS_SHORT[b.m]} ${b.y}`;
  return `${a.day}–${b.day} ${MONTHS_SHORT[a.m]} ${a.y}`;
}

export function periodLabel(kind: PeriodKind, date: ISODate): string {
  if (kind === "day") return longDate(date);
  if (kind === "week") return rangeLabel(periodRange("week", date));
  return monthLongLabel(date);
}

/** "Deleted today" / "Deleted yesterday" / "Deleted 3 days ago", counted in Accra calendar days. */
export function deletedAgo(deletedAtIso: string, now: Date = new Date()): string {
  const from = parse(toAccraDate(new Date(deletedAtIso)));
  const to = parse(todayInAccra(now));
  const days = Math.max(0, Math.round((to.getTime() - from.getTime()) / 86_400_000));
  if (days === 0) return "Deleted today";
  if (days === 1) return "Deleted yesterday";
  return `Deleted ${days} days ago`;
}
