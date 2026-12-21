"use server";

import { revalidatePath } from "next/cache";
import { fail, firstIssue, ok, unexpected } from "@/lib/action-utils";
import { getCurrentMember } from "@/lib/current-member.server";
import { insertExpenseOnce, isUuid } from "@/lib/data";
import { sql } from "@/lib/db";
import { formatGHS } from "@/lib/money";
import { expenseInputSchema } from "@/lib/schemas";
import type { ActionResult } from "@/lib/types";

const PICK_NAME = "Pick your name first";
const GONE = "This expense was deleted or no longer exists";
const MISSING_REF = "That category or person no longer exists. Reload and try again.";

function isForeignKeyViolation(e: unknown) {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "23503";
}

// Every action answers with an ActionResult and never throws: a thrown action replaces the
// page with the error screen and loses what the person typed.

export async function createExpense(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const member = await getCurrentMember();
    if (!member) return fail(PICK_NAME);
    const parsed = expenseInputSchema.safeParse(input);
    if (!parsed.success) return fail(firstIssue(parsed.error));
    const saved = await insertExpenseOnce({ ...parsed.data, recordedBy: member.id });
    revalidatePath("/", "layout");
    if (saved.outcome === "different") {
      return fail(
        `This expense was already saved as ${formatGHS(saved.storedAmountPesewas)} before the connection dropped. To change it, edit it from History.`,
      );
    }
    return ok({ id: saved.id });
  } catch (e) {
    if (isForeignKeyViolation(e)) return fail(MISSING_REF);
    return unexpected(e);
  }
}

export async function updateExpense(id: string, input: unknown): Promise<ActionResult> {
  try {
    const member = await getCurrentMember();
    if (!member) return fail(PICK_NAME);
    if (!isUuid(id)) return fail(GONE);
    const parsed = expenseInputSchema.safeParse(input);
    if (!parsed.success) return fail(firstIssue(parsed.error));
    const e = parsed.data;
    const rows = await sql`
      update expenses set
        description = ${e.description}, amount_pesewas = ${e.amountPesewas}, category_id = ${e.categoryId},
        expense_date = ${e.expenseDate}, purchased_by = ${e.purchasedBy}, notes = ${e.notes},
        updated_by = ${member.id}
      where id = ${id} and deleted_at is null
      returning id`;
    if (rows.length === 0) return fail(GONE);
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (err) {
    if (isForeignKeyViolation(err)) return fail(MISSING_REF);
    return unexpected(err);
  }
}

export async function deleteExpense(id: string): Promise<ActionResult> {
  try {
    const member = await getCurrentMember();
    if (!member) return fail(PICK_NAME);
    if (!isUuid(id)) return fail(GONE);
    const rows = await sql`
      update expenses set deleted_at = now(), updated_by = ${member.id}
      where id = ${id} and deleted_at is null returning id`;
    if (rows.length === 0) return fail(GONE);
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (e) {
    return unexpected(e);
  }
}

export async function restoreExpense(id: string): Promise<ActionResult> {
  try {
    const member = await getCurrentMember();
    if (!member) return fail(PICK_NAME);
    if (!isUuid(id)) return fail(GONE);
    const rows = await sql`
      update expenses set deleted_at = null, updated_by = ${member.id}
      where id = ${id} and deleted_at is not null returning id`;
    if (rows.length === 0) return fail("This expense is no longer in Recently deleted");
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (e) {
    return unexpected(e);
  }
}
