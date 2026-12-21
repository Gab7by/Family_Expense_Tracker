"use server";

import { revalidatePath } from "next/cache";
import { fail, firstIssue, ok, unexpected } from "@/lib/action-utils";
import { getCurrentMember } from "@/lib/current-member.server";
import { insertExpenseIdempotent, isUuid } from "@/lib/data";
import { sql } from "@/lib/db";
import { expenseInputSchema } from "@/lib/schemas";
import type { ActionResult } from "@/lib/types";

const PICK_NAME = "Pick your name first";
const GONE = "This expense was deleted or no longer exists";

function isForeignKeyViolation(e: unknown) {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "23503";
}

export async function createExpense(input: unknown): Promise<ActionResult<{ id: string }>> {
  const member = await getCurrentMember();
  if (!member) return fail(PICK_NAME);
  const parsed = expenseInputSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  try {
    const id = await insertExpenseIdempotent({ ...parsed.data, recordedBy: member.id });
    revalidatePath("/", "layout");
    return ok({ id });
  } catch (e) {
    if (isForeignKeyViolation(e)) return fail("That category or person no longer exists. Reload and try again.");
    return unexpected(e);
  }
}

export async function updateExpense(id: string, input: unknown): Promise<ActionResult> {
  const member = await getCurrentMember();
  if (!member) return fail(PICK_NAME);
  if (!isUuid(id)) return fail(GONE);
  const parsed = expenseInputSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const e = parsed.data;
  try {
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
    if (isForeignKeyViolation(err)) return fail("That category or person no longer exists. Reload and try again.");
    return unexpected(err);
  }
}

export async function deleteExpense(id: string): Promise<ActionResult> {
  const member = await getCurrentMember();
  if (!member) return fail(PICK_NAME);
  if (!isUuid(id)) return fail(GONE);
  try {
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
  const member = await getCurrentMember();
  if (!member) return fail(PICK_NAME);
  if (!isUuid(id)) return fail(GONE);
  try {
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
