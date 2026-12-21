import { describe, expect, it } from "vitest";
import { resolveCurrentMember } from "@/lib/current-member";
import type { Member } from "@/lib/types";

const members: Member[] = [
  { id: "11111111-1111-4111-8111-111111111111", displayName: "Ama", color: "#f00", active: true, sortOrder: 1 },
  { id: "22222222-2222-4222-8222-222222222222", displayName: "Kofi", color: "#0f0", active: false, sortOrder: 2 },
];

describe("resolveCurrentMember", () => {
  it("returns null when no name has been picked on this phone", () => {
    expect(resolveCurrentMember(undefined, members)).toBeNull();
    expect(resolveCurrentMember("", members)).toBeNull();
  });
  it("returns null for an unknown member id", () => {
    expect(resolveCurrentMember("33333333-3333-4333-8333-333333333333", members)).toBeNull();
  });
  it("returns null for a hidden member", () => {
    expect(resolveCurrentMember(members[1].id, members)).toBeNull();
  });
  it("returns the active member", () => {
    expect(resolveCurrentMember(members[0].id, members)).toEqual(members[0]);
  });
});
