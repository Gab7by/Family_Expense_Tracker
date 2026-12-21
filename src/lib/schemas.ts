import { z } from "zod";
import { parseAmount } from "./money";
import { isValidISODate, todayInAccra } from "./periods";
import type { Category, ISODate } from "./types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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
