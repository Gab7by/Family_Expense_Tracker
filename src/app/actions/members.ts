"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, firstIssue, isUniqueViolation, MEMBER_COLORS, ok, unexpected } from "@/lib/action-utils";
import { isUuid, setMemberActiveRow } from "@/lib/data";
import { sql } from "@/lib/db";
import type { ActionResult } from "@/lib/types";

const nameSchema = z.string().trim().min(1, "Enter a name").max(40, "Keep names under 40 letters");
const DUPLICATE = "Someone in the family already has that name";

export async function addMember(name: string): Promise<ActionResult<{ id: string }>> {
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  try {
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from members`;
    const [row] = await sql<{ id: string }[]>`
      insert into members (display_name, color, sort_order)
      values (${parsed.data}, ${MEMBER_COLORS[n % MEMBER_COLORS.length]}, ${n + 1})
      returning id`;
    revalidatePath("/", "layout");
    return ok({ id: row.id });
  } catch (e) {
    if (isUniqueViolation(e)) return fail(DUPLICATE);
    return unexpected(e);
  }
}

export async function renameMember(id: string, name: string): Promise<ActionResult> {
  if (!isUuid(id)) return fail("That person wasn't found");
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  try {
    await sql`update members set display_name = ${parsed.data} where id = ${id}`;
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (e) {
    if (isUniqueViolation(e)) return fail(DUPLICATE);
    return unexpected(e);
  }
}

export async function setMemberActive(id: string, active: boolean): Promise<ActionResult> {
  try {
    const result = await setMemberActiveRow(id, active);
    if (result === "missing") return fail("That person wasn't found");
    if (result === "last") return fail("Keep at least one person on the list");
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (e) {
    return unexpected(e);
  }
}
