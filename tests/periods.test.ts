import { describe, expect, it } from "vitest";
import {
  deletedAgo,
  addMonths,
  daysInRange,
  isValidISODate,
  monthKey,
  periodLabel,
  periodRange,
  shiftPeriod,
  toAccraDate,
  todayInAccra,
} from "@/lib/periods";

describe("todayInAccra", () => {
  it("uses Accra time, not the machine timezone (forced to UTC+14)", () => {
    expect(todayInAccra(new Date("2026-12-20T23:59:00Z"))).toBe("2026-12-20");
    expect(todayInAccra(new Date("2026-12-21T00:00:00Z"))).toBe("2026-12-21");
    expect(toAccraDate(new Date("2026-12-31T23:30:00Z"))).toBe("2026-12-31");
  });
});

describe("periodRange", () => {
  it("weeks run Monday to Sunday", () => {
    expect(periodRange("week", "2026-12-20")).toEqual({ from: "2026-12-14", to: "2026-12-20" });
    expect(periodRange("week", "2026-12-21")).toEqual({ from: "2026-12-21", to: "2026-12-27" });
    expect(periodRange("week", "2026-12-31")).toEqual({ from: "2026-12-28", to: "2027-01-03" });
  });
  it("months cover the whole calendar month, including leap years", () => {
    expect(periodRange("month", "2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(periodRange("month", "2026-02-10").to).toBe("2026-02-28");
    expect(periodRange("month", "2026-12-21")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });
  it("a day is just that day", () => {
    expect(periodRange("day", "2026-12-21")).toEqual({ from: "2026-12-21", to: "2026-12-21" });
  });
});

describe("shiftPeriod", () => {
  it("returns the anchor date of the shifted period", () => {
    expect(shiftPeriod("month", "2026-01-31", 1)).toBe("2026-02-01");
    expect(shiftPeriod("month", "2026-01-15", -1)).toBe("2025-12-01");
    expect(shiftPeriod("week", "2026-12-23", -1)).toBe("2026-12-14");
    expect(shiftPeriod("week", "2026-12-28", 1)).toBe("2027-01-04");
    expect(shiftPeriod("day", "2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("daysInRange", () => {
  it("lists each day inclusive", () => {
    const days = daysInRange({ from: "2026-12-14", to: "2026-12-20" });
    expect(days).toHaveLength(7);
    expect(days[0]).toBe("2026-12-14");
    expect(days[6]).toBe("2026-12-20");
    expect(daysInRange({ from: "2028-02-01", to: "2028-02-29" })).toHaveLength(29);
  });
});

describe("periodLabel", () => {
  it("labels days, weeks and months", () => {
    expect(periodLabel("day", "2026-12-21")).toBe("Mon 21 Dec 2026");
    expect(periodLabel("week", "2026-12-21")).toBe("21–27 Dec 2026");
    expect(periodLabel("week", "2026-11-30")).toBe("30 Nov – 6 Dec 2026");
    expect(periodLabel("week", "2026-12-31")).toBe("28 Dec 2026 – 3 Jan 2027");
    expect(periodLabel("month", "2026-12-21")).toBe("December 2026");
  });
});

describe("helpers", () => {
  it("validates ISO dates strictly", () => {
    expect(isValidISODate("2026-02-30")).toBe(false);
    expect(isValidISODate("2026-2-3")).toBe(false);
    expect(isValidISODate("garbage")).toBe(false);
    expect(isValidISODate("2028-02-29")).toBe(true);
  });
  it("monthKey and addMonths", () => {
    expect(monthKey("2026-12-21")).toBe("2026-12");
    expect(addMonths("2026-12-21", 1)).toBe("2027-01-21");
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
  });
});

describe("deletedAgo", () => {
  const now = new Date("2026-12-21T09:00:00Z"); // 09:00 in Accra
  it("counts Accra calendar days, not 24-hour blocks", () => {
    expect(deletedAgo("2026-12-21T00:30:00Z", now)).toBe("Deleted today");
    expect(deletedAgo("2026-12-20T23:59:00Z", now)).toBe("Deleted yesterday");
    expect(deletedAgo("2026-12-18T12:00:00Z", now)).toBe("Deleted 3 days ago");
  });
});
