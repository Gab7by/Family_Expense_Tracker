import { describe, expect, it } from "vitest";
import type { Row } from "@/lib/aggregate";
import {
  availableBalance,
  incomeByMember,
  incomeBySource,
  monthlyFlow,
  NOT_SPECIFIED_ID,
  periodFlow,
  sumIncome,
  type IncomeRow,
} from "@/lib/balance";
import type { IncomeSource, Member } from "@/lib/types";

const sources: IncomeSource[] = [
  { id: "salary", name: "Salary", color: "#16a34a", icon: "briefcase", sortOrder: 1, archived: false },
  { id: "gifts", name: "Gifts", color: "#db2777", icon: "gift", sortOrder: 3, archived: false },
];
const members: Member[] = [
  { id: "ama", displayName: "Ama", color: "#f00", active: true, sortOrder: 1 },
  { id: "kofi", displayName: "Kofi", color: "#0f0", active: true, sortOrder: 2 },
];
const income: IncomeRow[] = [
  { amountPesewas: 500000, sourceId: "salary", receivedDate: "2026-12-01", recordedBy: "ama", receivedBy: "ama", deletedAt: null },
  { amountPesewas: 20000, sourceId: "gifts", receivedDate: "2026-12-20", recordedBy: "kofi", receivedBy: null, deletedAt: null },
  { amountPesewas: 450000, sourceId: "salary", receivedDate: "2026-11-30", recordedBy: "kofi", receivedBy: "kofi", deletedAt: null },
  { amountPesewas: 777700, sourceId: "salary", receivedDate: "2026-12-05", recordedBy: "ama", receivedBy: "ama", deletedAt: "2026-12-06T09:00:00Z" },
];
const expenses: Row[] = [
  { amountPesewas: 12550, categoryId: "food", expenseDate: "2026-12-02", recordedBy: "ama", deletedAt: null },
  { amountPesewas: 30000, categoryId: "rent", expenseDate: "2026-11-15", recordedBy: "kofi", deletedAt: null },
  { amountPesewas: 99900, categoryId: "food", expenseDate: "2026-12-03", recordedBy: "ama", deletedAt: "2026-12-04T09:00:00Z" },
];

describe("availableBalance", () => {
  it("is opening balance plus income minus expenses", () => {
    expect(availableBalance(100000, 970000, 42550)).toBe(1027450);
  });
  it("can go negative when more went out than came in", () => {
    expect(availableBalance(0, 1000, 2550)).toBe(-1550);
  });
  it("is the opening balance when nothing is recorded", () => {
    expect(availableBalance(5000, 0, 0)).toBe(5000);
  });
});

describe("sumIncome", () => {
  it("excludes deleted income", () => {
    expect(sumIncome(income)).toBe(970000);
  });
});

describe("periodFlow", () => {
  it("totals money in and out and the difference, ignoring deleted rows", () => {
    expect(periodFlow(income, expenses)).toEqual({ in: 970000, out: 42550, net: 927450 });
  });
  it("is all zero for an empty period", () => {
    expect(periodFlow([], [])).toEqual({ in: 0, out: 0, net: 0 });
  });
  it("has a negative net when spending is higher", () => {
    expect(periodFlow([], expenses).net).toBe(-42550);
  });
});

describe("incomeBySource", () => {
  it("groups live income by source, largest first, with shares", () => {
    const r = incomeBySource(income, sources);
    expect(r.map((s) => [s.name, s.total])).toEqual([
      ["Salary", 950000],
      ["Gifts", 20000],
    ]);
    expect(r[0].share).toBeCloseTo(950000 / 970000);
  });
});

describe("incomeByMember", () => {
  it("credits the person who received it and puts the rest under Not specified", () => {
    expect(incomeByMember(income, members)).toEqual([
      { memberId: "ama", name: "Ama", total: 500000, count: 1 },
      { memberId: "kofi", name: "Kofi", total: 450000, count: 1 },
      { memberId: NOT_SPECIFIED_ID, name: "Not specified", total: 20000, count: 1 },
    ]);
  });
  it("is empty with no income", () => {
    expect(incomeByMember([], members)).toEqual([]);
  });
});

describe("monthlyFlow", () => {
  it("gives in, out and net for each of the last months, oldest first", () => {
    const r = monthlyFlow(income, expenses, "2026-12-21", 3);
    expect(r.map((m) => [m.month, m.in, m.out, m.net])).toEqual([
      ["2026-10", 0, 0, 0],
      ["2026-11", 450000, 30000, 420000],
      ["2026-12", 520000, 12550, 507450],
    ]);
  });
});
