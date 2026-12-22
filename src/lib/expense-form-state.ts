import type { ExpenseFormValues, IncomeFormValues } from "./schemas";
import type { ISODate } from "./types";

/**
 * The date an entry is saved with. Until the person changes the date field it follows "today",
 * so a form left open past midnight saves on the new day, not the day it was opened.
 */
export function effectiveDate(stored: ISODate, dateTouched: boolean, today: ISODate): ISODate {
  return dateTouched ? stored : today;
}

/** The blank entry after "Save & add another": a fresh request id, same category, same date rule. */
export function valuesAfterSave(
  saved: ExpenseFormValues,
  opts: { dateTouched: boolean; today: ISODate; newId: () => string },
): ExpenseFormValues {
  return {
    clientRequestId: opts.newId(),
    description: "",
    amount: "",
    categoryId: saved.categoryId,
    expenseDate: effectiveDate(saved.expenseDate, opts.dateTouched, opts.today),
    purchasedBy: "",
    notes: "",
  };
}

/** The same for the income form: fresh request id, same source, same date rule. */
export function incomeValuesAfterSave(
  saved: IncomeFormValues,
  opts: { dateTouched: boolean; today: ISODate; newId: () => string },
): IncomeFormValues {
  return {
    clientRequestId: opts.newId(),
    description: "",
    amount: "",
    sourceId: saved.sourceId,
    receivedDate: effectiveDate(saved.receivedDate, opts.dateTouched, opts.today),
    receivedBy: "",
    notes: "",
  };
}
