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
    // A second visible person, so hiding the first is never "the last one" whatever else is in the database.
    await sql`insert into members (display_name) values (${tag + "-other"})`;
    const [c] = await sql<{ id: string }[]>`insert into categories (name) values (${tag}) returning id`;
    categoryId = c.id;
  });

  afterAll(async () => {
    await sql`delete from income where recorded_by = ${memberId}`;
    await sql`delete from income_sources where name like ${tag + "%"}`;
    await sql`delete from expenses where recorded_by = ${memberId}`;
    await sql`delete from categories where id = ${categoryId} or name like ${tag + "%"}`;
    await sql`delete from members where id = ${memberId} or display_name like ${tag + "%"}`;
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
  it("removing an unused category deletes it", async () => {
    const [c] = await sql<{ id: string }[]>`insert into categories (name) values (${tag + "-unused"}) returning id`;
    expect(await data.removeCategoryRow(c.id)).toBe("deleted");
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from categories where id = ${c.id}`;
    expect(n).toBe(0);
    expect(await data.removeCategoryRow(randomUUID())).toBe("missing");
  });

  it("removing a used category archives it, keeps its expenses and drops its budget", async () => {
    await data.setBudgetRow(categoryId, 50000);
    expect((await data.listBudgets()).find((b) => b.categoryId === categoryId)?.monthlyLimitPesewas).toBe(50000);
    expect(await data.removeCategoryRow(categoryId)).toBe("archived");
    const all = await data.listCategories({ includeArchived: true });
    expect(all.find((c) => c.id === categoryId)?.archived).toBe(true);
    expect((await data.listExpenses({ categoryId })).length).toBeGreaterThan(0);
    expect((await data.listBudgets()).find((b) => b.categoryId === categoryId)).toBeUndefined();
    await sql`update categories set archived = false where id = ${categoryId}`;
  });

  it("setting an empty budget removes it", async () => {
    await data.setBudgetRow(categoryId, 1000);
    await data.setBudgetRow(categoryId, 2000);
    expect((await data.listBudgets()).find((b) => b.categoryId === categoryId)?.monthlyLimitPesewas).toBe(2000);
    await data.setBudgetRow(categoryId, null);
    expect((await data.listBudgets()).find((b) => b.categoryId === categoryId)).toBeUndefined();
  });

  it("purges expenses deleted more than 30 days ago and keeps recent ones", async () => {
    const old = await data.insertExpenseIdempotent(row({ description: `${tag} old deleted` }));
    const recent = await data.insertExpenseIdempotent(row({ description: `${tag} recent deleted` }));
    await sql`update expenses set deleted_at = now() - interval '31 days' where id = ${old}`;
    await sql`update expenses set deleted_at = now() - interval '29 days' where id = ${recent}`;
    expect(await data.purgeDeletedOlderThan(30)).toBeGreaterThanOrEqual(1);
    expect(await data.getExpense(old)).toBeNull();
    expect(await data.getExpense(recent)).not.toBeNull();
  });
  it("hides and unhides a member but never the last visible one", async () => {
    expect(await data.setMemberActiveRow(memberId, false)).toBe("ok");
    expect((await data.listMembers()).find((m) => m.id === memberId)).toBeUndefined();
    expect(await data.setMemberActiveRow(memberId, true)).toBe("ok");
    expect((await data.listMembers()).find((m) => m.id === memberId)).toBeDefined();
    expect(await data.setMemberActiveRow(randomUUID(), true)).toBe("missing");
    await sql.begin(async (tx) => {
      await tx`update members set active = false where id <> ${memberId}`;
      expect(await data.setMemberActiveRow(memberId, false, tx)).toBe("last");
      throw new Error("rollback");
    }).catch((e: Error) => expect(e.message).toBe("rollback"));
  });
  it("reports whether a retried save matches what was already stored", async () => {
    const input = row({ description: `${tag} retry`, amountPesewas: 1200 });
    expect((await data.insertExpenseOnce(input)).outcome).toBe("inserted");
    const same = await data.insertExpenseOnce(input);
    expect(same.outcome).toBe("same");
    const changed = await data.insertExpenseOnce({ ...input, amountPesewas: 12000 });
    expect(changed).toMatchObject({ id: same.id, outcome: "different", storedAmountPesewas: 1200 });
    expect((await data.getExpense(same.id))!.amountPesewas).toBe(1200);
  });

  describe("income", () => {
    let sourceId = "";
    beforeAll(async () => {
      const [r] = await sql<{ id: string }[]>`insert into income_sources (name) values (${tag + "-src"}) returning id`;
      sourceId = r.id;
    });
    const inc = (over: Partial<Parameters<typeof data.insertIncomeOnce>[0]> = {}) => ({
      clientRequestId: randomUUID(),
      description: `${tag} salary`,
      amountPesewas: 450000,
      sourceId,
      receivedDate: "2026-12-21",
      recordedBy: memberId,
      receivedBy: null,
      notes: null,
      ...over,
    });

    it("saving the same client request twice creates one income row, and says if it changed", async () => {
      const input = inc();
      const a = await data.insertIncomeOnce(input);
      expect(a.outcome).toBe("inserted");
      const b = await data.insertIncomeOnce(input);
      expect(b).toMatchObject({ id: a.id, outcome: "same" });
      const c = await data.insertIncomeOnce({ ...input, amountPesewas: 1 });
      expect(c).toMatchObject({ id: a.id, outcome: "different", storedAmountPesewas: 450000 });
      const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from income where client_request_id = ${input.clientRequestId}`;
      expect(n).toBe(1);
      expect(await data.getIncome(a.id)).toMatchObject({ amountPesewas: 450000, receivedDate: "2026-12-21", sourceId, deletedAt: null });
    });

    it("rejects zero income", async () => {
      await expect(data.insertIncomeOnce(inc({ amountPesewas: 0 }))).rejects.toThrow(/check/i);
    });

    it("leaves deleted income out of the all-time total and lists", async () => {
      const before = await data.allTimeIncomeTotal();
      const { id } = await data.insertIncomeOnce(inc({ amountPesewas: 12345, description: `${tag} gift` }));
      expect(await data.allTimeIncomeTotal()).toBe(before + 12345);
      await sql`update income set deleted_at = now() where id = ${id}`;
      expect(await data.allTimeIncomeTotal()).toBe(before);
      expect((await data.listIncome({ memberId })).some((i) => i.id === id)).toBe(false);
      expect((await data.listIncome({ deleted: "only" })).some((i) => i.id === id)).toBe(true);
    });

    it("filters income by source, member, range and search", async () => {
      const other = await data.insertIncomeOnce(inc({ description: `${tag} shop takings`, receivedBy: memberId, receivedDate: "2026-11-02" }));
      expect((await data.listIncome({ search: "shop takings", memberId })).map((i) => i.id)).toEqual([other.id]);
      expect((await data.listIncome({ sourceId, range: { from: "2026-11-01", to: "2026-11-30" } })).map((i) => i.id)).toEqual([other.id]);
    });

    it("removing a used source archives it and keeps its income", async () => {
      expect(await data.removeIncomeSourceRow(sourceId)).toBe("archived");
      expect((await data.listIncomeSources()).some((s) => s.id === sourceId)).toBe(false);
      expect((await data.listIncomeSources({ includeArchived: true })).find((s) => s.id === sourceId)?.archived).toBe(true);
      expect((await data.listIncome({ sourceId })).length).toBeGreaterThan(0);
      await sql`update income_sources set archived = false where id = ${sourceId}`;
    });

    it("removing an unused source deletes it", async () => {
      const [r] = await sql<{ id: string }[]>`insert into income_sources (name) values (${tag + "-unused"}) returning id`;
      expect(await data.removeIncomeSourceRow(r.id)).toBe("deleted");
    });

    it("purges income deleted more than 30 days ago", async () => {
      const { id } = await data.insertIncomeOnce(inc({ description: `${tag} old` }));
      await sql`update income set deleted_at = now() - interval '31 days' where id = ${id}`;
      await data.purgeDeletedOlderThan(30);
      expect(await data.getIncome(id)).toBeNull();
    });

    it("saves and reads back the opening balance", async () => {
      const settings = await data.getSettings();
      if (!settings) return; // no family set up in this database
      const original = settings.openingBalancePesewas;
      try {
        await data.setOpeningBalanceRow(123456);
        expect((await data.getSettings())!.openingBalancePesewas).toBe(123456);
      } finally {
        await data.setOpeningBalanceRow(original);
      }
      expect((await data.getSettings())!.openingBalancePesewas).toBe(original);
    });
  });
});
