import { byCategory, monthlyTrend, percentChange, sumPesewas, type CategoryTotal, type MemberTotal, type Row } from "./aggregate";
import { formatGHS } from "./money";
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

/** One plain sentence about a report period's money in and out. */
export function flowSentence(flow: Flow, title: string): string {
  if (flow.in === 0 && flow.out === 0) return `Nothing came in or went out for ${title}.`;
  if (flow.net > 0) return `Money in was more than money out for ${title}.`;
  if (flow.net === 0) return `Money in matched money out for ${title}.`;
  return `More went out than came in for ${title}.`;
}

/** Compares this month's income with last month's, rounded to a whole percent. */
export function incomeChangeSentence(currentIn: number, previous: { label: string; in: number }): string {
  const change = percentChange(currentIn, previous.in);
  const was = `${previous.label} (${formatGHS(previous.in)})`;
  if (change === null) return `No income in ${previous.label} to compare with.`;
  const rounded = Math.round(change);
  if (change === 0) return `Income is the same as ${was}.`;
  if (rounded === 0) return `Income is about the same as ${was}.`;
  return `Income is ${Math.abs(rounded)}% ${rounded > 0 ? "more" : "less"} than ${was}.`;
}

/**
 * The balance counts every recorded entry, whatever its date, on top of the opening balance.
 * Someone entering the money they hold today has to add back expenses already recorded and
 * take off income already recorded, or those entries are counted twice. Null when nothing is recorded.
 */
export function openingBalanceGuide(expensesPesewas: number, incomePesewas: number): string | null {
  if (expensesPesewas === 0 && incomePesewas === 0) return null;
  const parts = [
    expensesPesewas > 0 && `${formatGHS(expensesPesewas)} of expenses`,
    incomePesewas > 0 && `${formatGHS(incomePesewas)} of income`,
  ].filter(Boolean);
  const recorded = `So far the app has ${parts.join(" and ")} recorded.`;
  const diff = expensesPesewas - incomePesewas;
  if (diff === 0) return `${recorded} They cancel out, so you can enter the money you have today as it is.`;
  const adjust = diff > 0 ? `add ${formatGHS(diff)} to it` : `take ${formatGHS(-diff)} off it`;
  return `${recorded} If you are entering the money you have today, ${adjust} so those entries are not counted twice.`;
}
