"use server";

import { revalidatePath } from "next/cache";
import { fail, firstIssue, ok, unexpected } from "@/lib/action-utils";
import { getCurrentMember } from "@/lib/current-member.server";
import { insertIncomeOnce, isUuid } from "@/lib/data";
import { sql } from "@/lib/db";
import { formatGHS } from "@/lib/money";
import { incomeInputSchema } from "@/lib/schemas";
import type { ActionResult } from "@/lib/types";

const PICK_NAME = "Pick your name first";
const GONE = "This income was deleted or no longer exists";
const MISSING_REF = "That source or person no longer exists. Reload and try again.";

function isForeignKeyViolation(e: unknown) {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "23503";
}

// Like the expense actions: always answer with an ActionResult, never throw.

export async function createIncome(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const member = await getCurrentMember();
    if (!member) return fail(PICK_NAME);
    const parsed = incomeInputSchema.safeParse(input);
    if (!parsed.success) return fail(firstIssue(parsed.error));
    const saved = await insertIncomeOnce({ ...parsed.data, recordedBy: member.id });
    revalidatePath("/", "layout");
    if (saved.outcome === "different") {
      return fail(
        `This income was already saved as ${formatGHS(saved.storedAmountPesewas)} before the connection dropped. To change it, edit it from History.`,
      );
    }
    return ok({ id: saved.id });
  } catch (e) {
    if (isForeignKeyViolation(e)) return fail(MISSING_REF);
    return unexpected(e);
  }
}

export async function updateIncome(id: string, input: unknown): Promise<ActionResult> {
  try {
    const member = await getCurrentMember();
    if (!member) return fail(PICK_NAME);
    if (!isUuid(id)) return fail(GONE);
    const parsed = incomeInputSchema.safeParse(input);
    if (!parsed.success) return fail(firstIssue(parsed.error));
    const i = parsed.data;
    const rows = await sql`
      update income set
        description = ${i.description}, amount_pesewas = ${i.amountPesewas}, source_id = ${i.sourceId},
        received_date = ${i.receivedDate}, received_by = ${i.receivedBy}, notes = ${i.notes},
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

export async function deleteIncome(id: string): Promise<ActionResult> {
  try {
    const member = await getCurrentMember();
    if (!member) return fail(PICK_NAME);
    if (!isUuid(id)) return fail(GONE);
    const rows = await sql`
      update income set deleted_at = now(), updated_by = ${member.id}
      where id = ${id} and deleted_at is null returning id`;
    if (rows.length === 0) return fail(GONE);
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (e) {
    return unexpected(e);
  }
}

export async function restoreIncome(id: string): Promise<ActionResult> {
  try {
    const member = await getCurrentMember();
    if (!member) return fail(PICK_NAME);
    if (!isUuid(id)) return fail(GONE);
    const rows = await sql`
      update income set deleted_at = null, updated_by = ${member.id}
      where id = ${id} and deleted_at is not null returning id`;
    if (rows.length === 0) return fail("This income is no longer in Recently deleted");
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (e) {
    return unexpected(e);
  }
}
