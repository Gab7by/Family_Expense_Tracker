import { describe, expect, it } from "vitest";
import { createExpense, deleteExpense, restoreExpense, updateExpense } from "@/app/actions/expenses";

// Outside a request, reading the cookie throws. The actions must still answer with an
// error result: a thrown action sends the page to the error screen and wipes the form.
describe("expense actions never throw", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  it.each([
    ["createExpense", () => createExpense({})],
    ["updateExpense", () => updateExpense(id, {})],
    ["deleteExpense", () => deleteExpense(id)],
    ["restoreExpense", () => restoreExpense(id)],
  ])("%s returns ok:false when the member lookup fails", async (_name, call) => {
    const res = await call();
    expect(res.ok).toBe(false);
  });
});
