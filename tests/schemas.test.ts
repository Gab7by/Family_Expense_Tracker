import { describe, expect, it } from "vitest";
import { addDays, todayInAccra } from "@/lib/periods";
import {
  AMOUNT_ERROR,
  CATEGORY_COLORS,
  categoriesForForm,
  categoryInputSchema,
  expenseInputSchema,
  incomeInputSchema,
  incomeSourceInputSchema,
  parseBudgetAmount,
  parseOpeningBalance,
} from "@/lib/schemas";
import type { Category } from "@/lib/types";

const CAT = "11111111-1111-4111-8111-111111111111";
const MEMBER = "22222222-2222-4222-8222-222222222222";
const valid = {
  clientRequestId: "33333333-3333-4333-8333-333333333333",
  description: "  Rice and oil  ",
  amount: "12.50",
  categoryId: CAT,
  expenseDate: todayInAccra(),
  purchasedBy: "",
  notes: "",
};

const errorFor = (over: Partial<typeof valid>) => {
  const r = expenseInputSchema.safeParse({ ...valid, ...over });
  return r.success ? null : r.error.issues[0].message;
};

describe("expenseInputSchema", () => {
  it("transforms a valid form into a clean expense", () => {
    const r = expenseInputSchema.parse(valid);
    expect(r).toEqual({
      clientRequestId: valid.clientRequestId,
      description: "Rice and oil",
      amountPesewas: 1250,
      categoryId: CAT,
      expenseDate: todayInAccra(),
      purchasedBy: null,
      notes: null,
    });
  });

  it("keeps purchasedBy and notes when given", () => {
    const r = expenseInputSchema.parse({ ...valid, purchasedBy: MEMBER, notes: " for school " });
    expect(r.purchasedBy).toBe(MEMBER);
    expect(r.notes).toBe("for school");
  });

  it("explains each problem in plain words", () => {
    expect(errorFor({ description: "   " })).toBe("Enter what the money was spent on");
    expect(errorFor({ amount: "abc" })).toBe("Enter an amount like 25 or 12.50");
    expect(errorFor({ amount: "0" })).toBe("Enter an amount like 25 or 12.50");
    expect(errorFor({ categoryId: "" })).toBe("Pick a category");
    expect(errorFor({ expenseDate: addDays(todayInAccra(), 1) })).toBe("The date can't be in the future");
    expect(errorFor({ expenseDate: "2026-02-30" })).toBe("Pick a valid date");
    expect(errorFor({ description: "x".repeat(121) })).toBe("Keep the description under 120 letters");
    expect(errorFor({ notes: "x".repeat(501) })).toBe("Keep notes under 500 letters");
  });

  it("accepts today and past dates", () => {
    expect(errorFor({ expenseDate: todayInAccra() })).toBeNull();
    expect(errorFor({ expenseDate: "2024-01-01" })).toBeNull();
  });
});

describe("categoriesForForm", () => {
  const cats: Category[] = [
    { id: "a", name: "Food", color: "#000", icon: "x", sortOrder: 1, archived: false },
    { id: "b", name: "Old", color: "#000", icon: "x", sortOrder: 2, archived: true },
    { id: "c", name: "Older", color: "#000", icon: "x", sortOrder: 3, archived: true },
  ];
  it("shows active categories plus the expense's own archived one", () => {
    expect(categoriesForForm(cats, "b").map((c) => c.id)).toEqual(["a", "b"]);
    expect(categoriesForForm(cats).map((c) => c.id)).toEqual(["a"]);
  });
});

describe("categoryInputSchema", () => {
  it("trims the name and accepts a palette colour", () => {
    expect(categoryInputSchema.parse({ name: "  Gas  ", color: CATEGORY_COLORS[0] })).toEqual({ name: "Gas", color: CATEGORY_COLORS[0] });
  });
  it("rejects an empty or long name and an off-palette colour", () => {
    expect(categoryInputSchema.safeParse({ name: " ", color: CATEGORY_COLORS[0] }).error?.issues[0].message).toBe("Enter a category name");
    expect(categoryInputSchema.safeParse({ name: "x".repeat(41), color: CATEGORY_COLORS[0] }).error?.issues[0].message).toBe(
      "Keep category names under 40 letters",
    );
    expect(categoryInputSchema.safeParse({ name: "Gas", color: "#123456" }).error?.issues[0].message).toBe("Pick a colour from the list");
  });
  it("offers 15 distinct colours", () => {
    expect(new Set(CATEGORY_COLORS).size).toBe(15);
  });
});

describe("parseBudgetAmount", () => {
  it("treats an empty box as no budget", () => {
    expect(parseBudgetAmount("  ")).toEqual({ ok: true, pesewas: null });
  });
  it("parses amounts like the expense form", () => {
    expect(parseBudgetAmount("1,500")).toEqual({ ok: true, pesewas: 150000 });
    expect(parseBudgetAmount("GH₵ 250.50")).toEqual({ ok: true, pesewas: 25050 });
  });
  it("rejects words and zero", () => {
    expect(parseBudgetAmount("abc")).toEqual({ ok: false, error: AMOUNT_ERROR });
    expect(parseBudgetAmount("0")).toEqual({ ok: false, error: AMOUNT_ERROR });
  });
});

const SOURCE = "44444444-4444-4444-8444-444444444444";
const validIncome = {
  clientRequestId: "55555555-5555-4555-8555-555555555555",
  description: "  December salary  ",
  amount: "4,500.00",
  sourceId: SOURCE,
  receivedDate: todayInAccra(),
  receivedBy: MEMBER,
  notes: "  paid early ",
};
const incomeErrorFor = (over: Partial<typeof validIncome>) => {
  const r = incomeInputSchema.safeParse({ ...validIncome, ...over });
  return r.success ? null : r.error.issues[0].message;
};

describe("incomeInputSchema", () => {
  it("transforms a valid form into clean income", () => {
    expect(incomeInputSchema.parse(validIncome)).toEqual({
      clientRequestId: validIncome.clientRequestId,
      description: "December salary",
      amountPesewas: 450000,
      sourceId: SOURCE,
      receivedDate: validIncome.receivedDate,
      receivedBy: MEMBER,
      notes: "paid early",
    });
  });
  it("turns an empty Received by and notes into null", () => {
    const r = incomeInputSchema.parse({ ...validIncome, receivedBy: "", notes: "  " });
    expect(r.receivedBy).toBeNull();
    expect(r.notes).toBeNull();
  });
  it("asks where the money came from", () => {
    expect(incomeErrorFor({ description: "   " })).toBe("Enter where the money came from");
  });
  it("asks for a source", () => {
    expect(incomeErrorFor({ sourceId: "" })).toBe("Pick a source");
  });
  it("rejects zero, words and a comma used as a decimal mark", () => {
    expect(incomeErrorFor({ amount: "0" })).toBe(AMOUNT_ERROR);
    expect(incomeErrorFor({ amount: "lots" })).toBe(AMOUNT_ERROR);
    expect(incomeErrorFor({ amount: "12,50" })).toBe(AMOUNT_ERROR);
  });
  it("rejects a future date and a bad date", () => {
    expect(incomeErrorFor({ receivedDate: addDays(todayInAccra(), 1) })).toBe("The date can't be in the future");
    expect(incomeErrorFor({ receivedDate: "2026-02-30" })).toBe("Pick a valid date");
  });
});

describe("incomeSourceInputSchema", () => {
  it("names sources in its messages", () => {
    const r = incomeSourceInputSchema.safeParse({ name: " ", color: CATEGORY_COLORS[0] });
    expect(r.success ? null : r.error.issues[0].message).toBe("Enter a source name");
    expect(incomeSourceInputSchema.parse({ name: " Rent from shop ", color: CATEGORY_COLORS[1] })).toEqual({ name: "Rent from shop", color: CATEGORY_COLORS[1] });
  });
});

describe("parseOpeningBalance", () => {
  it("treats blank and zero as no opening balance", () => {
    expect(parseOpeningBalance("  ")).toEqual({ ok: true, pesewas: 0 });
    expect(parseOpeningBalance("0")).toEqual({ ok: true, pesewas: 0 });
    expect(parseOpeningBalance("0.00")).toEqual({ ok: true, pesewas: 0 });
  });
  it("reads amounts like the other money boxes", () => {
    expect(parseOpeningBalance("GH₵ 2,000.50")).toEqual({ ok: true, pesewas: 200050 });
  });
  it("rejects words, negatives and comma decimals", () => {
    expect(parseOpeningBalance("abc")).toEqual({ ok: false, error: AMOUNT_ERROR });
    expect(parseOpeningBalance("-50")).toEqual({ ok: false, error: AMOUNT_ERROR });
    expect(parseOpeningBalance("12,50")).toEqual({ ok: false, error: AMOUNT_ERROR });
  });
});
