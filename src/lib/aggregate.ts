import { addDays, addMonths, daysInRange, monthKey, monthShortLabel, periodRange, shortDate } from "./periods";
import type { Budget, Category, DateRange, Expense, ISODate, Member } from "./types";

/** The fields aggregation needs. Rows with deletedAt set are always ignored. */
export type Row = Pick<Expense, "amountPesewas" | "categoryId" | "expenseDate" | "recordedBy" | "deletedAt">;

function live<T extends Row>(rows: T[]): T[] {
  return rows.filter((r) => r.deletedAt === null);
}

export function sumPesewas(rows: Row[]): number {
  let total = 0;
  for (const r of live(rows)) total += r.amountPesewas;
  return total;
}

export type CategoryTotal = { categoryId: string; name: string; color: string; total: number; share: number };

export function byCategory(rows: Row[], categories: Category[]): CategoryTotal[] {
  const totals = new Map<string, number>();
  for (const r of live(rows)) totals.set(r.categoryId, (totals.get(r.categoryId) ?? 0) + r.amountPesewas);
  const grand = [...totals.values()].reduce((s, v) => s + v, 0);
  const byId = new Map(categories.map((c) => [c.id, c]));
  return [...totals.entries()]
    .filter(([, total]) => total > 0)
    .map(([categoryId, total]) => {
      const c = byId.get(categoryId);
      return { categoryId, name: c?.name ?? "Unknown", color: c?.color ?? "#9ca3af", total, share: grand ? total / grand : 0 };
    })
    .sort((a, b) => b.total - a.total);
}

export type DayTotal = { date: ISODate; total: number };

export function byDay(rows: Row[], range: DateRange): DayTotal[] {
  const totals = new Map<string, number>();
  for (const r of live(rows)) totals.set(r.expenseDate, (totals.get(r.expenseDate) ?? 0) + r.amountPesewas);
  return daysInRange(range).map((date) => ({ date, total: totals.get(date) ?? 0 }));
}

export type WeekTotal = { label: string; from: ISODate; to: ISODate; total: number };

export function byWeekOfMonth(rows: Row[], monthDate: ISODate): WeekTotal[] {
  const month = periodRange("month", monthDate);
  const weeks: WeekTotal[] = [];
  let from = month.from;
  while (from <= month.to) {
    const weekEnd = periodRange("week", from).to;
    const to = weekEnd < month.to ? weekEnd : month.to;
    const day1 = Number(from.slice(8));
    const label = from === to ? shortDate(from) : `${day1}–${shortDate(to)}`;
    weeks.push({ label, from, to, total: 0 });
    from = addDays(to, 1);
  }
  for (const r of live(rows)) {
    const w = weeks.find((wk) => r.expenseDate >= wk.from && r.expenseDate <= wk.to);
    if (w) w.total += r.amountPesewas;
  }
  return weeks;
}

export type MemberTotal = { memberId: string; name: string; total: number; count: number };

export function byMember(rows: Row[], members: Member[]): MemberTotal[] {
  const acc = new Map<string, { total: number; count: number }>();
  for (const r of live(rows)) {
    const m = acc.get(r.recordedBy) ?? { total: 0, count: 0 };
    m.total += r.amountPesewas;
    m.count += 1;
    acc.set(r.recordedBy, m);
  }
  const names = new Map(members.map((m) => [m.id, m.displayName]));
  return [...acc.entries()]
    .map(([memberId, v]) => ({ memberId, name: names.get(memberId) ?? "Unknown", total: v.total, count: v.count }))
    .sort((a, b) => b.total - a.total);
}

export type MonthTotal = { month: string; label: string; total: number };

export function monthlyTrend(rows: Row[], endDate: ISODate, months = 6): MonthTotal[] {
  const out: MonthTotal[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = addMonths(`${endDate.slice(0, 7)}-01`, -i);
    out.push({ month: monthKey(d), label: monthShortLabel(d), total: 0 });
  }
  const index = new Map(out.map((m) => [m.month, m]));
  for (const r of live(rows)) {
    const m = index.get(monthKey(r.expenseDate));
    if (m) m.total += r.amountPesewas;
  }
  return out;
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export type BudgetLine = { categoryId: string; name: string; color: string; limit: number; spent: number; ratio: number };

export function budgetProgress(rows: Row[], budgets: Budget[], categories: Category[]): BudgetLine[] {
  const spent = new Map<string, number>();
  for (const r of live(rows)) spent.set(r.categoryId, (spent.get(r.categoryId) ?? 0) + r.amountPesewas);
  const byId = new Map(categories.map((c) => [c.id, c]));
  return budgets
    .filter((b) => b.monthlyLimitPesewas > 0)
    .map((b) => {
      const c = byId.get(b.categoryId);
      const s = spent.get(b.categoryId) ?? 0;
      return {
        categoryId: b.categoryId,
        name: c?.name ?? "Unknown",
        color: c?.color ?? "#9ca3af",
        limit: b.monthlyLimitPesewas,
        spent: s,
        ratio: s / b.monthlyLimitPesewas,
      };
    });
}

export function topDay(days: DayTotal[]): DayTotal | null {
  let best: DayTotal | null = null;
  for (const d of days) if (d.total > 0 && (!best || d.total > best.total)) best = d;
  return best;
}
