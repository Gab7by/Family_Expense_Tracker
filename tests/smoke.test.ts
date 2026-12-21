import { describe, expect, it } from "vitest";

describe("test environment", () => {
  it("runs with the local timezone forced to UTC+14", () => {
    expect(new Date("2026-01-01T00:00:00Z").getTimezoneOffset()).toBe(-840);
  });
});
