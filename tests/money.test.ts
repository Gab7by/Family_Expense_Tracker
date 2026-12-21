import { describe, expect, it } from "vitest";
import { formatGHS, parseAmount, pesewasToInput, MAX_PESEWAS } from "@/lib/money";

describe("parseAmount", () => {
  it.each([
    ["12.50", 1250],
    ["12.5", 1250],
    ["1,200", 120000],
    [" 7 ", 700],
    ["GH₵ 20", 2000],
    ["GHS20.05", 2005],
    ["ghs 3", 300],
    ["0.1", 10],
    ["0.29", 29],
    ["10000000", MAX_PESEWAS],
    ["1,234,567.50", 123456750],
    ["10,000", 1000000],
  ])("parses %j as %i pesewas", (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });

  it.each(["", "0", "0.00", "-3", "abc", "12.345", "1.2.3", "99999999999", "10000000.01", ".5", "5.", "12,50", "1,20", "1,2,0,0", ",500", "1,2345", "1200,"])(
    "rejects %j",
    (bad) => {
      expect(parseAmount(bad)).toBeNull();
    },
  );
});

describe("formatGHS", () => {
  it("formats with the cedi sign and thousands separators", () => {
    expect(formatGHS(125000)).toBe("GH₵1,250.00");
    expect(formatGHS(0)).toBe("GH₵0.00");
    expect(formatGHS(5)).toBe("GH₵0.05");
    expect(formatGHS(123456789)).toBe("GH₵1,234,567.89");
  });

  it("has an ASCII form for PDFs", () => {
    expect(formatGHS(125000, { ascii: true })).toBe("GHS 1,250.00");
  });
});

describe("pesewasToInput", () => {
  it("renders an editable decimal", () => {
    expect(pesewasToInput(1250)).toBe("12.50");
    expect(pesewasToInput(7)).toBe("0.07");
    expect(pesewasToInput(120000)).toBe("1200.00");
  });
});
