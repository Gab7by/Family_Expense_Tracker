import { byCategory, monthlyTrend, sumPesewas, type CategoryTotal, type MemberTotal, type Row } from "./aggregate";
import type { Income, IncomeSource, ISODate, Member } from "./types";

/** The income fields the totals need. Rows with deletedAt set are always ignored. */
export type IncomeRow = Pick<Income, "amountPesewas" | "sourceId" | "receivedDate" | "recordedBy" | "receivedBy" | "deletedAt">;

/** memberId used for income with no "Received by". */
export const NOT_SPECIFIED_ID = "not-specified";

/** Income in the shape the expense aggregations take, so the same tested sums are reused. */
export function incomeAsRow(i: IncomeRow): Row {
  return { amountPesewas: i.amountPesewas, categoryId: i.sourceId, expenseDate: i.receivedDate, recordedBy: i.recordedBy, deletedAt: i.deletedAt };
}

/** Opening balance + all income − all expenses, in pesewas. Can be negative. */
export function availableBalance(openingPesewas: number, incomePesewas: number, expensePesewas: number): number {
  return openingPesewas + incomePesewas - expensePesewas;
}

export function sumIncome(rows: IncomeRow[]): number {
  return sumPesewas(rows.map(incomeAsRow));
}

export type Flow = { in: number; out: number; net: number };

/** Money in, money out and the difference for one set of rows (usually one period). */
export function periodFlow(income: IncomeRow[], expenses: Row[]): Flow {
  const inflow = sumIncome(income);
  const out = sumPesewas(expenses);
  return { in: inflow, out, net: inflow - out };
}

export function incomeBySource(rows: IncomeRow[], sources: IncomeSource[]): CategoryTotal[] {
  return byCategory(rows.map(incomeAsRow), sources);
}

/** Income per person who received it, largest first; income with nobody named is "Not specified", last. */
export function incomeByMember(rows: IncomeRow[], members: Member[]): MemberTotal[] {
  const acc = new Map<string, { total: number; count: number }>();
  for (const r of rows) {
    if (r.deletedAt !== null) continue;
    const key = r.receivedBy ?? NOT_SPECIFIED_ID;
    const m = acc.get(key) ?? { total: 0, count: 0 };
    m.total += r.amountPesewas;
    m.count += 1;
    acc.set(key, m);
  }
  const names = new Map(members.map((m) => [m.id, m.displayName]));
  const named = [...acc.entries()]
    .filter(([id]) => id !== NOT_SPECIFIED_ID)
    .map(([memberId, v]) => ({ memberId, name: names.get(memberId) ?? "Unknown", total: v.total, count: v.count }))
    .sort((a, b) => b.total - a.total);
  const none = acc.get(NOT_SPECIFIED_ID);
  return none ? [...named, { memberId: NOT_SPECIFIED_ID, name: "Not specified", ...none }] : named;
}

export type MonthFlow = { month: string; label: string } & Flow;

/** In, out and net for each of the `months` calendar months ending with endDate's month, oldest first. */
export function monthlyFlow(income: IncomeRow[], expenses: Row[], endDate: ISODate, months = 6): MonthFlow[] {
  const ins = monthlyTrend(income.map(incomeAsRow), endDate, months);
  const outs = monthlyTrend(expenses, endDate, months);
  return ins.map((m, i) => ({ month: m.month, label: m.label, in: m.total, out: outs[i].total, net: m.total - outs[i].total }));
}
