"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { fail, firstIssue, isUniqueViolation, MEMBER_COLORS, ok, unexpected } from "@/lib/action-utils";
import { MEMBER_COOKIE, MEMBER_COOKIE_MAX_AGE } from "@/lib/current-member";
import { getSettings, isUuid, listMembers } from "@/lib/data";
import { sql } from "@/lib/db";
import type { ActionResult } from "@/lib/types";

const familyName = z.string().trim().min(1, "Enter your family name").max(60, "Keep the family name under 60 letters");
const memberName = z.string().trim().min(1, "Enter a name").max(40, "Keep names under 40 letters");

const setupSchema = z.object({
  familyName,
  memberNames: z
    .array(z.string())
    .transform((names) => names.map((n) => n.trim()).filter(Boolean))
    .pipe(
      z
        .array(memberName)
        .min(1, "Add at least one family member")
        .max(20, "You can add up to 20 people now, and more later")
        .refine((names) => new Set(names.map((n) => n.toLowerCase())).size === names.length, {
          message: "Two people have the same name — make each name different",
        }),
    ),
});

export async function completeSetup(input: { familyName: string; memberNames: string[] }): Promise<ActionResult> {
  const parsed = setupSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  try {
    if (await getSettings()) return fail("This family is already set up");
    const { familyName: name, memberNames } = parsed.data;
    await sql.begin(async (tx) => {
      await tx`insert into family_settings (id, family_name) values (1, ${name})`;
      for (const [i, n] of memberNames.entries()) {
        await tx`insert into members (display_name, color, sort_order)
                 values (${n}, ${MEMBER_COLORS[i % MEMBER_COLORS.length]}, ${i + 1})`;
      }
    });
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (e) {
    if (isUniqueViolation(e)) return fail("This family is already set up");
    return unexpected(e);
  }
}

export async function saveFamilyName(name: string): Promise<ActionResult> {
  const parsed = familyName.safeParse(name);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  try {
    await sql`update family_settings set family_name = ${parsed.data} where id = 1`;
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (e) {
    return unexpected(e);
  }
}

export async function chooseMember(memberId: string): Promise<ActionResult> {
  if (!isUuid(memberId)) return fail("Pick a name from the list");
  try {
    const members = await listMembers();
    if (!members.some((m) => m.id === memberId)) return fail("That person isn't on the list any more");
    const store = await cookies();
    store.set(MEMBER_COOKIE, memberId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: MEMBER_COOKIE_MAX_AGE,
      secure: process.env.NODE_ENV === "production",
    });
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (e) {
    return unexpected(e);
  }
}
