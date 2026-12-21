import { byCategory, type CategoryTotal, type Row } from "./aggregate";
import { periodRange } from "./periods";
import type { Category, ISODate, Member } from "./types";

export type StatRow = Row & { purchasedBy: string | null };
export type PeriodStat = { total: number; count: number };
export type MemberSummary = {
  /** null is the "Not specified" group (bought-for view only). */
  memberId: string | null;
  name: string;
  color: string;
  active: boolean;
  today: PeriodStat;
  week: PeriodStat;
  month: PeriodStat;
  allTime: PeriodStat;
  topCategories: CategoryTotal[];
};
export type CountBy = "recorded" | "bought";

const NOT_SPECIFIED = "Not specified";
const empty = (): PeriodStat => ({ total: 0, count: 0 });

/**
 * One card per person: spending today / this week / this month / all time and their top 3
 * categories this month. "recorded" credits recorded_by; "bought" credits purchased_by and
 * puts expenses with none under "Not specified". Hidden members appear only if they have spending.
 */
export function memberSummaries(rows: StatRow[], members: Member[], categories: Category[], today: ISODate, by: CountBy): MemberSummary[] {
  const week = periodRange("week", today);
  const month = periodRange("month", today);
  const groups = new Map<string | null, StatRow[]>();
  for (const r of rows) {
    if (r.deletedAt !== null) continue;
    const key = by === "recorded" ? r.recordedBy : r.purchasedBy;
    const list = groups.get(key) ?? [];
    list.push(r);
    groups.set(key, list);
  }

  const summarize = (memberId: string | null, name: string, color: string, active: boolean): MemberSummary => {
    const s: MemberSummary = { memberId, name, color, active, today: empty(), week: empty(), month: empty(), allTime: empty(), topCategories: [] };
    const mine = groups.get(memberId) ?? [];
    const monthRows: StatRow[] = [];
    for (const r of mine) {
      const add = (p: PeriodStat) => {
        p.total += r.amountPesewas;
        p.count += 1;
      };
      add(s.allTime);
      if (r.expenseDate === today) add(s.today);
      if (r.expenseDate >= week.from && r.expenseDate <= week.to) add(s.week);
      if (r.expenseDate >= month.from && r.expenseDate <= month.to) {
        add(s.month);
        monthRows.push(r);
      }
    }
    s.topCategories = byCategory(monthRows, categories).slice(0, 3);
    return s;
  };

  const out = [...members]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .filter((m) => m.active || groups.has(m.id))
    .map((m) => summarize(m.id, m.displayName, m.color, m.active));
  if (by === "bought" && groups.has(null)) out.push(summarize(null, NOT_SPECIFIED, "#9aa5a0", true));
  return out;
}
