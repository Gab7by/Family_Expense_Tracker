import { describe, expect, it } from "vitest";
import { parseReportParams } from "@/lib/report-params";

const TODAY = "2026-12-21";

describe("parseReportParams", () => {
  it("defaults to this month", () => {
    expect(parseReportParams({}, TODAY)).toEqual({ view: "month", date: TODAY, range: { from: "2026-12-01", to: "2026-12-31" } });
  });

  it("reads day and week views", () => {
    expect(parseReportParams({ view: "day", date: "2026-12-05" }, TODAY).range).toEqual({ from: "2026-12-05", to: "2026-12-05" });
    expect(parseReportParams({ view: "week", date: "2026-12-31" }, TODAY).range).toEqual({ from: "2026-12-28", to: "2027-01-03" });
  });

  it("falls back on bad input", () => {
    expect(parseReportParams({ view: "year", date: "2026-02-30" }, TODAY)).toMatchObject({ view: "month", date: TODAY });
  });

  it("reads a custom range, swapping it if backwards", () => {
    expect(parseReportParams({ view: "custom", from: "2026-12-10", to: "2026-11-01" }, TODAY)).toEqual({
      view: "custom",
      date: TODAY,
      range: { from: "2026-11-01", to: "2026-12-10" },
    });
  });

  it("uses this month for a custom view without dates", () => {
    expect(parseReportParams({ view: "custom" }, TODAY).range).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });
});
