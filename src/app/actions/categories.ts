"use server";

import { revalidatePath } from "next/cache";
import { fail, firstIssue, isUniqueViolation, ok, unexpected } from "@/lib/action-utils";
import { isUuid, removeCategoryRow } from "@/lib/data";
import { sql } from "@/lib/db";
import { categoryInputSchema } from "@/lib/schemas";
import type { ActionResult } from "@/lib/types";

const DUPLICATE = "There's already a category with that name";
const NOT_FOUND = "That category wasn't found";

export async function addCategory(input: { name: string; color: string }): Promise<ActionResult<{ id: string }>> {
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  try {
    const [row] = await sql<{ id: string }[]>`
      insert into categories (name, color, sort_order)
      values (${parsed.data.name}, ${parsed.data.color}, (select coalesce(max(sort_order), 0) + 1 from categories))
      returning id`;
    revalidatePath("/", "layout");
    return ok({ id: row.id });
  } catch (e) {
    if (isUniqueViolation(e)) return fail(DUPLICATE);
    return unexpected(e);
  }
}

export async function updateCategory(id: string, input: { name: string; color: string }): Promise<ActionResult> {
  if (!isUuid(id)) return fail(NOT_FOUND);
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  try {
    const r = await sql`update categories set name = ${parsed.data.name}, color = ${parsed.data.color} where id = ${id}`;
    if (r.count === 0) return fail(NOT_FOUND);
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (e) {
    if (isUniqueViolation(e)) return fail(DUPLICATE);
    return unexpected(e);
  }
}

/** Deletes an unused category; archives one that expenses use. */
export async function removeCategory(id: string): Promise<ActionResult<"deleted" | "archived">> {
  try {
    const result = await removeCategoryRow(id);
    if (result === "missing") return fail(NOT_FOUND);
    revalidatePath("/", "layout");
    return ok(result);
  } catch (e) {
    return unexpected(e);
  }
}

export async function unarchiveCategory(id: string): Promise<ActionResult> {
  if (!isUuid(id)) return fail(NOT_FOUND);
  try {
    const r = await sql`update categories set archived = false where id = ${id}`;
    if (r.count === 0) return fail(NOT_FOUND);
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (e) {
    return unexpected(e);
  }
}
