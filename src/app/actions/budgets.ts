"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, unexpected } from "@/lib/action-utils";
import { isUuid, setBudgetRow } from "@/lib/data";
import { parseBudgetAmount } from "@/lib/schemas";
import type { ActionResult } from "@/lib/types";

/** An empty amount removes the budget. Returns the saved limit in pesewas (null when removed). */
export async function setBudget(categoryId: string, amount: string): Promise<ActionResult<number | null>> {
  if (!isUuid(categoryId)) return fail("That category wasn't found");
  const parsed = parseBudgetAmount(amount);
  if (!parsed.ok) return fail(parsed.error);
  try {
    await setBudgetRow(categoryId, parsed.pesewas);
    revalidatePath("/", "layout");
    return ok(parsed.pesewas);
  } catch (e) {
    if ((e as { code?: string }).code === "23503") return fail("That category wasn't found");
    return unexpected(e);
  }
}
