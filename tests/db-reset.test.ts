import { describe, expect, it } from "vitest";
import { resetDb } from "@/lib/db";

const g = globalThis as unknown as { __fetGeneration?: number; __fetSql?: unknown };

describe("resetDb", () => {
  it("replaces a stale pool only once when parallel queries all notice it", async () => {
    g.__fetGeneration = 7;
    g.__fetSql = undefined;
    await Promise.all([resetDb(7), resetDb(7), resetDb(7)]);
    expect(g.__fetGeneration).toBe(8);
  });

  it("ignores a report about a pool that was already replaced", async () => {
    g.__fetGeneration = 3;
    await resetDb(2);
    expect(g.__fetGeneration).toBe(3);
  });
});
