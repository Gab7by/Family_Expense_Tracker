import { describe, expect, it } from "vitest";
import type { Row } from "@/lib/aggregate";
import {
  availableBalance,
  flowSentence,
  incomeByMember,
  incomeChangeSentence,
  openingBalanceGuide,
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

describe("flowSentence", () => {
  it("says nothing moved when the period is empty", () => {
    expect(flowSentence({ in: 0, out: 0, net: 0 }, "this week")).toBe("Nothing came in or went out for this week.");
  });
  it("says money in matched money out when they are equal", () => {
    expect(flowSentence({ in: 500, out: 500, net: 0 }, "today")).toBe("Money in matched money out for today.");
  });
  it("says more came in when net is positive", () => {
    expect(flowSentence({ in: 900, out: 100, net: 800 }, "December 2026")).toBe("Money in was more than money out for December 2026.");
  });
  it("says more went out when net is negative", () => {
    expect(flowSentence({ in: 100, out: 900, net: -800 }, "today")).toBe("More went out than came in for today.");
  });
});

describe("incomeChangeSentence", () => {
  const nov = { label: "November", in: 100000 };
  it("has nothing to compare with when last month had no income", () => {
    expect(incomeChangeSentence(5000, { label: "November", in: 0 })).toBe("No income in November to compare with.");
  });
  it("says the same as when income is unchanged", () => {
    expect(incomeChangeSentence(100000, nov)).toBe("Income is the same as November (GH₵1,000.00).");
  });
  it("says about the same as when the change rounds to 0%", () => {
    expect(incomeChangeSentence(100300, nov)).toBe("Income is about the same as November (GH₵1,000.00).");
    expect(incomeChangeSentence(99700, nov)).toBe("Income is about the same as November (GH₵1,000.00).");
  });
  it("gives the rounded percentage more or less", () => {
    expect(incomeChangeSentence(125000, nov)).toBe("Income is 25% more than November (GH₵1,000.00).");
    expect(incomeChangeSentence(60000, nov)).toBe("Income is 40% less than November (GH₵1,000.00).");
  });
});

describe("openingBalanceGuide", () => {
  it("says nothing when nothing is recorded yet", () => {
    expect(openingBalanceGuide(0, 0)).toBeNull();
  });
  it("tells you to add recorded expenses back to today's money", () => {
    expect(openingBalanceGuide(65000, 0)).toBe(
      "So far the app has GH₵650.00 of expenses recorded. If you are entering the money you have today, add GH₵650.00 to it so those entries are not counted twice.",
    );
  });
  it("tells you to take recorded income off today's money", () => {
    expect(openingBalanceGuide(0, 200000)).toBe(
      "So far the app has GH₵2,000.00 of income recorded. If you are entering the money you have today, take GH₵2,000.00 off it so those entries are not counted twice.",
    );
  });
  it("uses the difference when both are recorded", () => {
    expect(openingBalanceGuide(65000, 15000)).toBe(
      "So far the app has GH₵650.00 of expenses and GH₵150.00 of income recorded. If you are entering the money you have today, add GH₵500.00 to it so those entries are not counted twice.",
    );
    expect(openingBalanceGuide(15000, 15000)).toBe(
      "So far the app has GH₵150.00 of expenses and GH₵150.00 of income recorded. They cancel out, so you can enter the money you have today as it is.",
    );
  });
});
