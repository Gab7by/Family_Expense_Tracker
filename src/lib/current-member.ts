import type { Member } from "./types";

/** Cookie holding the id of the family member using this phone. */
export const MEMBER_COOKIE = "fet_member";
export const MEMBER_COOKIE_MAX_AGE = 60 * 60 * 24 * 400; // 400 days, the browser maximum

/** The member a cookie points to, or null if missing, unknown or hidden. */
export function resolveCurrentMember(cookieValue: string | undefined, members: Member[]): Member | null {
  if (!cookieValue) return null;
  const m = members.find((x) => x.id === cookieValue);
  return m && m.active ? m : null;
}
