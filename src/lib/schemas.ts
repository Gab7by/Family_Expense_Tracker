import { z } from "zod";
import { UUID_RE } from "./ids";
import { parseAmount } from "./money";
import { isValidISODate, todayInAccra } from "./periods";
import type { Category, ISODate } from "./types";

const uuid = (message: string) => z.string().regex(UUID_RE, message);

export const AMOUNT_ERROR = "Enter an amount like 25 or 12.50";

export const expenseInputSchema = z
  .object({
    clientRequestId: uuid("Something went wrong with this form. Reload the page and try again."),
    description: z
      .string()
      .trim()
      .min(1, "Enter what the money was spent on")
      .max(120, "Keep the description under 120 letters"),
    amount: z.string(),
    categoryId: uuid("Pick a category"),
    expenseDate: z.string(),
    purchasedBy: z.union([z.literal(""), uuid("Pick someone from the list")]),
    notes: z.string().trim().max(500, "Keep notes under 500 letters"),
  })
  .superRefine((v, ctx) => {
    if (parseAmount(v.amount) === null) ctx.addIssue({ code: "custom", path: ["amount"], message: AMOUNT_ERROR });
    if (!isValidISODate(v.expenseDate)) {
      ctx.addIssue({ code: "custom", path: ["expenseDate"], message: "Pick a valid date" });
    } else if (v.expenseDate > todayInAccra()) {
      ctx.addIssue({ code: "custom", path: ["expenseDate"], message: "The date can't be in the future" });
    }
  })
  .transform((v) => ({
    clientRequestId: v.clientRequestId,
    description: v.description,
    amountPesewas: parseAmount(v.amount) as number,
    categoryId: v.categoryId,
    expenseDate: v.expenseDate as ISODate,
    purchasedBy: v.purchasedBy === "" ? null : v.purchasedBy,
    notes: v.notes === "" ? null : v.notes,
  }));

export type ExpenseFormValues = z.input<typeof expenseInputSchema>;
export type ExpenseInput = z.output<typeof expenseInputSchema>;

/** Active categories, plus the expense's own category even if it has since been archived. */
export function categoriesForForm(all: Category[], currentCategoryId?: string): Category[] {
  return all.filter((c) => !c.archived || c.id === currentCategoryId);
}

/** The fixed colour choices for categories (the seed palette). */
export const CATEGORY_COLORS = [
  "#16a34a", "#2563eb", "#ca8a04", "#0891b2", "#7c3aed", "#b45309", "#4f46e5", "#dc2626",
  "#db2777", "#0d9488", "#ea580c", "#c026d3", "#9333ea", "#475569", "#78716c",
] as const;

const namedColourSchema = (noun: string) =>
  z.object({
    name: z.string().trim().min(1, `Enter a ${noun} name`).max(40, `Keep ${noun} names under 40 letters`),
    color: z.string().refine((c) => (CATEGORY_COLORS as readonly string[]).includes(c), "Pick a colour from the list"),
  });

export const categoryInputSchema = namedColourSchema("category");
export type CategoryInput = z.infer<typeof categoryInputSchema>;

/** Income sources are managed like categories, with their own wording. */
export const incomeSourceInputSchema = namedColourSchema("source");

/** Budget box: empty removes the budget, otherwise a positive amount like the expense form takes. */
export function parseBudgetAmount(input: string): { ok: true; pesewas: number | null } | { ok: false; error: string } {
  if (input.trim() === "") return { ok: true, pesewas: null };
  const p = parseAmount(input);
  if (p === null || p <= 0) return { ok: false, error: AMOUNT_ERROR };
  return { ok: true, pesewas: p };
}

export const incomeInputSchema = z
  .object({
    clientRequestId: uuid("Something went wrong with this form. Reload the page and try again."),
    description: z
      .string()
      .trim()
      .min(1, "Enter where the money came from")
      .max(120, "Keep the description under 120 letters"),
    amount: z.string(),
    sourceId: uuid("Pick a source"),
    receivedDate: z.string(),
    receivedBy: z.union([z.literal(""), uuid("Pick someone from the list")]),
    notes: z.string().trim().max(500, "Keep notes under 500 letters"),
  })
  .superRefine((v, ctx) => {
    if (parseAmount(v.amount) === null) ctx.addIssue({ code: "custom", path: ["amount"], message: AMOUNT_ERROR });
    if (!isValidISODate(v.receivedDate)) {
      ctx.addIssue({ code: "custom", path: ["receivedDate"], message: "Pick a valid date" });
    } else if (v.receivedDate > todayInAccra()) {
      ctx.addIssue({ code: "custom", path: ["receivedDate"], message: "The date can't be in the future" });
    }
  })
  .transform((v) => ({
    clientRequestId: v.clientRequestId,
    description: v.description,
    amountPesewas: parseAmount(v.amount) as number,
    sourceId: v.sourceId,
    receivedDate: v.receivedDate as ISODate,
    receivedBy: v.receivedBy === "" ? null : v.receivedBy,
    notes: v.notes === "" ? null : v.notes,
  }));

export type IncomeFormValues = z.input<typeof incomeInputSchema>;
export type IncomeInput = z.output<typeof incomeInputSchema>;

const ZERO_RE = /^(gh₵|ghs|₵)?\s*0+(\.0{1,2})?$/i;

/** Opening balance box: blank or zero means none; otherwise a positive amount like the other money boxes. */
export function parseOpeningBalance(input: string): { ok: true; pesewas: number } | { ok: false; error: string } {
  const t = input.trim();
  if (t === "" || ZERO_RE.test(t)) return { ok: true, pesewas: 0 };
  const p = parseAmount(t);
  if (p === null) return { ok: false, error: AMOUNT_ERROR };
  return { ok: true, pesewas: p };
}
