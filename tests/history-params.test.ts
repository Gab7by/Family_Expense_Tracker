import { describe, expect, it } from "vitest";
import { HISTORY_LIMIT, historyType, parseHistoryParams, parseIncomeHistoryParams } from "@/lib/history-params";

const CAT = "11111111-1111-4111-8111-111111111111";
const MEM = "22222222-2222-4222-8222-222222222222";

describe("parseHistoryParams", () => {
  it("builds a filter from valid params", () => {
    expect(parseHistoryParams({ q: " rice ", category: CAT, member: MEM, from: "2026-12-01", to: "2026-12-31" })).toEqual({
      search: "rice",
      categoryId: CAT,
      memberId: MEM,
      range: { from: "2026-12-01", to: "2026-12-31" },
      limit: HISTORY_LIMIT,
    });
  });

  it("ignores invalid values", () => {
    expect(parseHistoryParams({ q: "   ", category: "nope", member: "x", from: "2026-13-01", to: "garbage" })).toEqual({ limit: HISTORY_LIMIT });
  });

  it("swaps a backwards date range", () => {
    expect(parseHistoryParams({ from: "2026-12-31", to: "2026-12-01" }).range).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  it("treats a single date as an open-ended range", () => {
    expect(parseHistoryParams({ from: "2026-12-05" }).range).toEqual({ from: "2026-12-05", to: "9999-12-31" });
    expect(parseHistoryParams({ to: "2026-12-05" }).range).toEqual({ from: "0001-01-01", to: "2026-12-05" });
  });

  it("uses the first value when a param repeats", () => {
    expect(parseHistoryParams({ q: ["a", "b"] }).search).toBe("a");
  });
});

describe("historyType", () => {
  it("is income only for type=income", () => {
    expect(historyType({ type: "income" })).toBe("income");
    expect(historyType({})).toBe("expense");
    expect(historyType({ type: "other" })).toBe("expense");
  });
});

describe("parseIncomeHistoryParams", () => {
  it("reads the category box as the income source", () => {
    expect(parseIncomeHistoryParams({ type: "income", q: "salary", category: CAT, member: MEM, from: "2026-12-31", to: "2026-12-01" })).toEqual({
      search: "salary",
      sourceId: CAT,
      memberId: MEM,
      range: { from: "2026-12-01", to: "2026-12-31" },
      limit: HISTORY_LIMIT,
    });
  });
});
