import type { ZodError } from "zod";
import type { ActionResult } from "./types";

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

export function firstIssue(error: ZodError): string {
  return error.issues[0]?.message ?? "Please check what you entered";
}

/** Postgres unique-violation check. */
export function isUniqueViolation(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "23505";
}

export function unexpected(e: unknown): { ok: false; error: string } {
  console.error(e);
  return fail("Couldn't save right now. Check your connection and try again.");
}

export const MEMBER_COLORS = ["#0f766e", "#b45309", "#7c3aed", "#be123c", "#1d4ed8", "#4d7c0f", "#c2410c", "#0e7490", "#a21caf", "#334155"];
