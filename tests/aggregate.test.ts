import { describe, expect, it } from "vitest";
import {
  budgetProgress,
  byCategory,
  byDay,
  byMember,
  byWeekOfMonth,
  monthlyTrend,
  percentChange,
  sumPesewas,
  topDay,
  type Row,
} from "@/lib/aggregate";
import type { Category, Member } from "@/lib/types";

const cats: Category[] = [
  { id: "food", name: "Food and Groceries", color: "#16a34a", icon: "shopping-basket", sortOrder: 1, archived: false },
  { id: "fuel", name: "Transportation and Fuel", color: "#2563eb", icon: "fuel", sortOrder: 2, archived: false },
];
const members: Member[] = [
  { id: "ama", displayName: "Ama", color: "#f00", active: true, sortOrder: 1 },
  { id: "kofi", displayName: "Kofi", color: "#0f0", active: true, sortOrder: 2 },
];
const rows: Row[] = [
  { amountPesewas: 10000, categoryId: "food", expenseDate: "2026-12-14", recordedBy: "ama", deletedAt: null },
  { amountPesewas: 2500, categoryId: "food", expenseDate: "2026-12-14", recordedBy: "kofi", deletedAt: null },
  { amountPesewas: 5000, categoryId: "fuel", expenseDate: "2026-12-16", recordedBy: "kofi", deletedAt: null },
  { amountPesewas: 1, categoryId: "fuel", expenseDate: "2026-12-16", recordedBy: "ama", deletedAt: null },
  { amountPesewas: 7000, categoryId: "food", expenseDate: "2026-12-20", recordedBy: "ama", deletedAt: null },
  { amountPesewas: 99999, categoryId: "food", expenseDate: "2026-12-20", recordedBy: "ama", deletedAt: "2026-12-20T10:00:00Z" },
];

describe("sumPesewas", () => {
  it("excludes deleted rows", () => {
    expect(sumPesewas(rows)).toBe(24501);
  });
  it("is 0 for no rows", () => {
    expect(sumPesewas([])).toBe(0);
  });
});

describe("byCategory", () => {
  it("totals add up to the overall total and shares to 1", () => {
    const result = byCategory(rows, cats);
    expect(result.map((r) => r.categoryId)).toEqual(["food", "fuel"]);
    expect(result.reduce((s, r) => s + r.total, 0)).toBe(sumPesewas(rows));
    expect(Math.abs(result.reduce((s, r) => s + r.share, 0) - 1)).toBeLessThan(1e-9);
    expect(result[0]).toMatchObject({ name: "Food and Groceries", total: 19500, color: "#16a34a" });
  });
  it("labels unknown categories", () => {
    const result = byCategory([{ ...rows[0], categoryId: "gone" }], cats);
    expect(result[0].name).toBe("Unknown");
  });
  it("is empty for no rows", () => {
    expect(byCategory([], cats)).toEqual([]);
  });
});

describe("byDay", () => {
  it("covers every day of the range with zeros", () => {
    const days = byDay(rows, { from: "2026-12-14", to: "2026-12-20" });
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual({ date: "2026-12-14", total: 12500 });
    expect(days[1]).toEqual({ date: "2026-12-15", total: 0 });
    expect(days[6]).toEqual({ date: "2026-12-20", total: 7000 });
  });
});

describe("byWeekOfMonth", () => {
  it("splits the month into Monday-start weeks clipped to the month", () => {
    const weeks = byWeekOfMonth(rows, "2026-12-15");
    expect(weeks.map((w) => w.label)).toEqual(["1–6 Dec", "7–13 Dec", "14–20 Dec", "21–27 Dec", "28–31 Dec"]);
    expect(weeks[2].total).toBe(24501);
    expect(weeks[0].from).toBe("2026-12-01");
    expect(weeks[4].to).toBe("2026-12-31");
  });
});

describe("byMember", () => {
  it("totals and counts per recorder, largest first", () => {
    expect(byMember(rows, members)).toEqual([
      { memberId: "ama", name: "Ama", total: 17001, count: 3 },
      { memberId: "kofi", name: "Kofi", total: 7500, count: 2 },
    ]);
  });
});

describe("monthlyTrend", () => {
  it("returns oldest-first months ending at the given month", () => {
    const trend = monthlyTrend(
      [...rows, { amountPesewas: 300, categoryId: "food", expenseDate: "2026-11-02", recordedBy: "ama", deletedAt: null }],
      "2026-12-21",
      3,
    );
    expect(trend).toEqual([
      { month: "2026-10", label: "Oct", total: 0 },
      { month: "2026-11", label: "Nov", total: 300 },
      { month: "2026-12", label: "Dec", total: 24501 },
    ]);
  });
});

describe("percentChange", () => {
  it("compares with the previous value", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(5, 0)).toBeNull();
  });
});

describe("topDay", () => {
  it("finds the highest day or null when nothing was spent", () => {
    expect(topDay([{ date: "a", total: 1 }, { date: "b", total: 5 }])).toEqual({ date: "b", total: 5 });
    expect(topDay([{ date: "a", total: 0 }])).toBeNull();
    expect(topDay([])).toBeNull();
  });
});

describe("budgetProgress", () => {
  it("reports spent against the monthly limit", () => {
    const result = budgetProgress(
      [{ amountPesewas: 120, categoryId: "food", expenseDate: "2026-12-01", recordedBy: "ama", deletedAt: null }],
      [{ categoryId: "food", monthlyLimitPesewas: 100 }],
      cats,
    );
    expect(result).toEqual([{ categoryId: "food", name: "Food and Groceries", color: "#16a34a", limit: 100, spent: 120, ratio: 1.2 }]);
  });
});
