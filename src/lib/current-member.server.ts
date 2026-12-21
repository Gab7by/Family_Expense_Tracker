import "server-only";
import { cookies } from "next/headers";
import { listMembers } from "./data";
import { MEMBER_COOKIE, resolveCurrentMember } from "./current-member";
import type { Member } from "./types";

export async function getCurrentMember(): Promise<Member | null> {
  const store = await cookies();
  const members = await listMembers({ includeHidden: true });
  return resolveCurrentMember(store.get(MEMBER_COOKIE)?.value, members);
}
