import { describe, expect, it } from "vitest";
import { memberSummaries, type StatRow } from "@/lib/member-stats";
import type { Category, Member } from "@/lib/types";

const FOOD = "11111111-1111-4111-8111-111111111111";
const FUEL = "22222222-2222-4222-8222-222222222222";
const POWER = "55555555-5555-4555-8555-555555555555";
const WATER = "66666666-6666-4666-8666-666666666666";
const AMA = "33333333-3333-4333-8333-333333333333";
const KOFI = "44444444-4444-4444-8444-444444444444";
const YAW = "77777777-7777-4777-8777-777777777777";

const cat = (id: string, name: string): Category => ({ id, name, color: "#000", icon: "x", sortOrder: 0, archived: false });
const categories = [cat(FOOD, "Food"), cat(FUEL, "Fuel"), cat(POWER, "Power"), cat(WATER, "Water")];
const members: Member[] = [
  { id: KOFI, displayName: "Kofi", color: "#222", active: true, sortOrder: 2 },
  { id: AMA, displayName: "Ama", color: "#111", active: true, sortOrder: 1 },
  { id: YAW, displayName: "Yaw", color: "#333", active: false, sortOrder: 3 },
];

const r = (expenseDate: string, amountPesewas: number, recordedBy: string, categoryId = FOOD, purchasedBy: string | null = null, deletedAt: string | null = null): StatRow => ({
  expenseDate,
  amountPesewas,
  recordedBy,
  categoryId,
  purchasedBy,
  deletedAt,
});

// Today is Monday 21 Dec 2026: week 21–27 Dec, month December.
const TODAY = "2026-12-21";
const rows: StatRow[] = [
  r("2026-12-21", 1000, AMA, FOOD, KOFI),
  r("2026-12-20", 500, AMA, FUEL), // last week, this month
  r("2026-11-30", 700, AMA, POWER), // last month
  r("2026-12-21", 300, AMA, WATER),
  r("2026-12-10", 200, AMA, POWER),
  r("2026-12-21", 9999, AMA, FOOD, null, "2026-12-21T10:00:00Z"), // deleted: never counted
  r("2026-12-02", 400, KOFI, FUEL, AMA),
];

describe("memberSummaries by recorded_by", () => {
  const out = memberSummaries(rows, members, categories, TODAY, "recorded");

  it("lists active members in sort order and leaves out hidden members with no spending", () => {
    expect(out.map((m) => m.name)).toEqual(["Ama", "Kofi"]);
  });

  it("counts today, this week, this month and all time, ignoring deleted rows", () => {
    const ama = out[0];
    expect(ama.today).toEqual({ total: 1300, count: 2 });
    expect(ama.week).toEqual({ total: 1300, count: 2 });
    expect(ama.month).toEqual({ total: 2000, count: 4 });
    expect(ama.allTime).toEqual({ total: 2700, count: 5 });
  });

  it("gives the top 3 categories this month, biggest first", () => {
    expect(out[0].topCategories.map((c) => [c.name, c.total])).toEqual([
      ["Food", 1000],
      ["Fuel", 500],
      ["Water", 300],
    ]);
  });

  it("shows a hidden member once they have spending", () => {
    const withYaw = memberSummaries([...rows, r("2026-12-01", 100, YAW)], members, categories, TODAY, "recorded");
    expect(withYaw.map((m) => [m.name, m.active])).toEqual([
      ["Ama", true],
      ["Kofi", true],
      ["Yaw", false],
    ]);
  });
});

describe("memberSummaries by purchased_by", () => {
  const out = memberSummaries(rows, members, categories, TODAY, "bought");

  it("credits the person it was for and groups the rest under Not specified", () => {
    expect(out.map((m) => [m.name, m.allTime.total])).toEqual([
      ["Ama", 400],
      ["Kofi", 1000],
      ["Not specified", 1700],
    ]);
    expect(out[2].memberId).toBeNull();
  });

  it("totals across people equal the overall total", () => {
    const sum = out.reduce((s, m) => s + m.allTime.total, 0);
    expect(sum).toBe(3100);
  });
});
