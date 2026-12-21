import { describe, expect, it } from "vitest";
import { effectiveDate, valuesAfterSave } from "@/lib/expense-form-state";
import type { ExpenseFormValues } from "@/lib/schemas";

const CAT = "11111111-1111-4111-8111-111111111111";
const saved: ExpenseFormValues = {
  clientRequestId: "33333333-3333-4333-8333-333333333333",
  description: "Bread",
  amount: "15",
  categoryId: CAT,
  expenseDate: "2026-12-31",
  purchasedBy: "",
  notes: "x",
};

describe("effectiveDate", () => {
  it("follows today while the person hasn't changed the date (form left open past midnight)", () => {
    expect(effectiveDate("2026-12-31", false, "2027-01-01")).toBe("2027-01-01");
  });
  it("keeps a date the person picked", () => {
    expect(effectiveDate("2026-12-20", true, "2027-01-01")).toBe("2026-12-20");
  });
});

describe("valuesAfterSave (Save & add another)", () => {
  it("starts a blank entry with a fresh request id, keeping the category", () => {
    const next = valuesAfterSave(saved, { dateTouched: false, today: "2027-01-01", newId: () => "44444444-4444-4444-8444-444444444444" });
    expect(next).toEqual({
      clientRequestId: "44444444-4444-4444-8444-444444444444",
      description: "",
      amount: "",
      categoryId: CAT,
      expenseDate: "2027-01-01",
      purchasedBy: "",
      notes: "",
    });
  });
  it("keeps a picked date for the next entry", () => {
    expect(valuesAfterSave(saved, { dateTouched: true, today: "2027-01-01", newId: () => "x" }).expenseDate).toBe("2026-12-31");
  });
});
