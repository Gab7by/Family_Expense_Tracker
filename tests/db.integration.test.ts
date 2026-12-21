import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("database (integration)", async () => {
  const data = await import("@/lib/data");
  const { sql } = await import("@/lib/db");
  const tag = `zz-test-${randomUUID().slice(0, 8)}`;
  let memberId = "";
  let categoryId = "";

  beforeAll(async () => {
    const [m] = await sql<{ id: string }[]>`insert into members (display_name) values (${tag}) returning id`;
    memberId = m.id;
    const [c] = await sql<{ id: string }[]>`insert into categories (name) values (${tag}) returning id`;
    categoryId = c.id;
  });

  afterAll(async () => {
    await sql`delete from expenses where recorded_by = ${memberId}`;
    await sql`delete from categories where id = ${categoryId}`;
    await sql`delete from members where id = ${memberId}`;
    await sql.end({ timeout: 5 });
  });

  const row = (over: Partial<Parameters<typeof data.insertExpenseIdempotent>[0]> = {}) => ({
    clientRequestId: randomUUID(),
    description: `${tag} rice`,
    amountPesewas: 1250,
    categoryId,
    expenseDate: "2026-12-21",
    recordedBy: memberId,
    purchasedBy: null,
    notes: null,
    ...over,
  });

  it("saving the same client request twice creates one expense", async () => {
    const input = row();
    const a = await data.insertExpenseIdempotent(input);
    const b = await data.insertExpenseIdempotent(input);
    expect(b).toBe(a);
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from expenses where client_request_id = ${input.clientRequestId}`;
    expect(n).toBe(1);
  });

  it("rejects zero and negative amounts", async () => {
    await expect(data.insertExpenseIdempotent(row({ amountPesewas: 0 }))).rejects.toThrow(/check/i);
    await expect(data.insertExpenseIdempotent(row({ amountPesewas: -5 }))).rejects.toThrow(/check/i);
  });

  it("maps rows to domain types with exact amounts and plain dates", async () => {
    const id = await data.insertExpenseIdempotent(row({ amountPesewas: 99999999, description: `${tag} big` }));
    const e = await data.getExpense(id);
    expect(e).toMatchObject({ id, amountPesewas: 99999999, expenseDate: "2026-12-21", recordedBy: memberId, deletedAt: null });
    expect(typeof e!.createdAt).toBe("string");
    expect(await data.getExpense("not-a-uuid")).toBeNull();
  });

  it("archiving a category keeps its expenses", async () => {
    await sql`update categories set archived = true where id = ${categoryId}`;
    const list = await data.listExpenses({ categoryId });
    expect(list.length).toBeGreaterThan(0);
    const cats = await data.listCategories();
    expect(cats.find((c) => c.id === categoryId)).toBeUndefined();
    const all = await data.listCategories({ includeArchived: true });
    expect(all.find((c) => c.id === categoryId)?.archived).toBe(true);
    await sql`update categories set archived = false where id = ${categoryId}`;
  });

  it("search treats % and _ literally", async () => {
    await data.insertExpenseIdempotent(row({ description: `${tag} 50% off rice` }));
    await data.insertExpenseIdempotent(row({ description: `${tag} 500 cedis` }));
    const hits = await data.listExpenses({ search: "50%", memberId });
    expect(hits.map((h) => h.description)).toEqual([`${tag} 50% off rice`]);
  });

  it("filters by member, range and deleted state", async () => {
    const id = await data.insertExpenseIdempotent(row({ description: `${tag} to delete`, expenseDate: "2026-11-30" }));
    await sql`update expenses set deleted_at = now() where id = ${id}`;
    const live = await data.listExpenses({ memberId });
    expect(live.find((e) => e.id === id)).toBeUndefined();
    const deleted = await data.listExpenses({ memberId, deleted: "only" });
    expect(deleted.map((e) => e.id)).toEqual([id]);
    const inRange = await data.listExpenses({ memberId, range: { from: "2026-12-21", to: "2026-12-21" } });
    expect(inRange.every((e) => e.expenseDate === "2026-12-21")).toBe(true);
    expect(await data.allTimeTotal()).toBeGreaterThan(0);
  });
});
