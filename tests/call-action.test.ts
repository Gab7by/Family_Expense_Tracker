import { describe, expect, it } from "vitest";
import { callAction, CONNECTION_LOST } from "@/lib/call-action";

describe("callAction", () => {
  it("passes a server action's result through", async () => {
    expect(await callAction(async () => ({ ok: true as const, data: 5 }))).toEqual({ ok: true, data: 5 });
    expect(await callAction(async () => ({ ok: false as const, error: "Pick a category" }))).toEqual({ ok: false, error: "Pick a category" });
  });

  it("turns a dropped connection (a rejected action call) into an error result instead of throwing", async () => {
    const res = await callAction(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(res).toEqual({ ok: false, error: CONNECTION_LOST });
  });
});
