import "server-only";
import { sql, withDb, type Queryable } from "./db";
import type { Budget, Category, DateRange, Expense, FamilySettings, Income, IncomeSource, ISODate, Member } from "./types";

import { isUuid } from "./ids";

export { isUuid };

/** Escape LIKE wildcards so user search text is matched literally. */
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

const iso = (d: Date | string | null): string | null => (d === null ? null : d instanceof Date ? d.toISOString() : d);

type ExpenseRow = {
  id: string;
  description: string;
  amount_pesewas: number;
  category_id: string;
  expense_date: ISODate;
  recorded_by: string;
  purchased_by: string | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
  updated_by: string | null;
  deleted_at: Date | null;
};

function toExpense(r: ExpenseRow): Expense {
  return {
    id: r.id,
    description: r.description,
    amountPesewas: r.amount_pesewas,
    categoryId: r.category_id,
    expenseDate: r.expense_date,
    recordedBy: r.recorded_by,
    purchasedBy: r.purchased_by,
    notes: r.notes,
    createdAt: iso(r.created_at)!,
    updatedAt: iso(r.updated_at)!,
    updatedBy: r.updated_by,
    deletedAt: iso(r.deleted_at),
  };
}

export async function getSettings(): Promise<FamilySettings | null> {
  return withDb(async () => {
    const rows = await sql<{ family_name: string; opening_balance_pesewas: number }[]>`
      select family_name, opening_balance_pesewas from family_settings where id = 1`;
    return rows[0]
      ? { familyName: rows[0].family_name, openingBalancePesewas: rows[0].opening_balance_pesewas, currency: "GHS", timezone: "Africa/Accra" }
      : null;
  });
}

export async function listMembers(opts?: { includeHidden?: boolean }): Promise<Member[]> {
  return withDb(async () => {
    const rows = await sql<{ id: string; display_name: string; color: string; active: boolean; sort_order: number }[]>`
      select id, display_name, color, active, sort_order from members
      ${opts?.includeHidden ? sql`` : sql`where active`}
      order by sort_order, lower(display_name)`;
    return rows.map((r) => ({ id: r.id, displayName: r.display_name, color: r.color, active: r.active, sortOrder: r.sort_order }));
  });
}

export async function listCategories(opts?: { includeArchived?: boolean }): Promise<Category[]> {
  return withDb(async () => {
    const rows = await sql<{ id: string; name: string; color: string; icon: string; sort_order: number; archived: boolean }[]>`
      select id, name, color, icon, sort_order, archived from categories
      ${opts?.includeArchived ? sql`` : sql`where not archived`}
      order by sort_order, lower(name)`;
    return rows.map((r) => ({ id: r.id, name: r.name, color: r.color, icon: r.icon, sortOrder: r.sort_order, archived: r.archived }));
  });
}

export async function listBudgets(): Promise<Budget[]> {
  return withDb(async () => {
    const rows = await sql<{ category_id: string; monthly_limit_pesewas: number }[]>`
      select category_id, monthly_limit_pesewas from budgets`;
    return rows.map((r) => ({ categoryId: r.category_id, monthlyLimitPesewas: r.monthly_limit_pesewas }));
  });
}

export async function getExpense(id: string): Promise<Expense | null> {
  return withDb(async () => {
    if (!isUuid(id)) return null;
    const rows = await sql<ExpenseRow[]>`select * from expenses where id = ${id}`;
    return rows[0] ? toExpense(rows[0]) : null;
  });
}

export type ExpenseFilter = {
  range?: DateRange;
  categoryId?: string;
  memberId?: string;
  search?: string;
  deleted?: "exclude" | "only" | "include";
  limit?: number;
};

export async function listExpenses(f: ExpenseFilter = {}): Promise<Expense[]> {
  return withDb(async () => {
    const deleted = f.deleted ?? "exclude";
    const search = f.search?.trim();
    const rows = await sql<ExpenseRow[]>`
      select * from expenses
      where true
      ${deleted === "exclude" ? sql`and deleted_at is null` : deleted === "only" ? sql`and deleted_at is not null` : sql``}
      ${f.range ? sql`and expense_date between ${f.range.from} and ${f.range.to}` : sql``}
      ${isUuid(f.categoryId) ? sql`and category_id = ${f.categoryId}` : sql``}
      ${isUuid(f.memberId) ? sql`and (recorded_by = ${f.memberId} or purchased_by = ${f.memberId})` : sql``}
      ${search ? sql`and description ilike ${"%" + escapeLike(search) + "%"} escape '\\'` : sql``}
      order by ${deleted === "only" ? sql`deleted_at desc` : sql`expense_date desc, created_at desc`}
      ${f.limit ? sql`limit ${f.limit}` : sql``}`;
    return rows.map(toExpense);
  });
}

export async function allTimeTotal(): Promise<number> {
  return withDb(async () => {
    const [r] = await sql<{ total: number }[]>`
      select coalesce(sum(amount_pesewas), 0)::bigint as total from expenses where deleted_at is null`;
    return r.total;
  });
}

export type NewExpense = {
  clientRequestId: string;
  description: string;
  amountPesewas: number;
  categoryId: string;
  expenseDate: ISODate;
  recordedBy: string;
  purchasedBy: string | null;
  notes: string | null;
};

/** Insert once per clientRequestId; a retry returns the id of the first insert. */
export type InsertOutcome = {
  id: string;
  /** inserted: new row. same: this request was already saved with these values. different: it was
   *  already saved (an earlier attempt landed) but with other values, which were kept. */
  outcome: "inserted" | "same" | "different";
  storedAmountPesewas: number;
};

/**
 * Insert once per clientRequestId. A retry of a save whose first attempt landed never adds a second row,
 * and says whether what is stored matches what was sent this time.
 */
export async function insertExpenseOnce(e: NewExpense): Promise<InsertOutcome> {
  return withDb(async () => {
    const inserted = await sql<{ id: string }[]>`
      insert into expenses (client_request_id, description, amount_pesewas, category_id, expense_date,
                            recorded_by, purchased_by, notes, updated_by)
      values (${e.clientRequestId}, ${e.description}, ${e.amountPesewas}, ${e.categoryId}, ${e.expenseDate},
              ${e.recordedBy}, ${e.purchasedBy}, ${e.notes}, ${e.recordedBy})
      on conflict (client_request_id) do nothing
      returning id`;
    if (inserted.length === 1) return { id: inserted[0].id, outcome: "inserted", storedAmountPesewas: e.amountPesewas };
    const [r] = await sql<ExpenseRow[]>`select * from expenses where client_request_id = ${e.clientRequestId}`;
    const stored = toExpense(r);
    const same =
      stored.description === e.description &&
      stored.amountPesewas === e.amountPesewas &&
      stored.categoryId === e.categoryId &&
      stored.expenseDate === e.expenseDate &&
      stored.recordedBy === e.recordedBy &&
      stored.purchasedBy === e.purchasedBy &&
      stored.notes === e.notes;
    return { id: stored.id, outcome: same ? "same" : "different", storedAmountPesewas: stored.amountPesewas };
  });
}

/** Insert once per clientRequestId and return the expense id (new or existing). */
export async function insertExpenseIdempotent(e: NewExpense): Promise<string> {
  return (await insertExpenseOnce(e)).id;
}

/**
 * Remove a category: deleted outright when no expense (live or deleted) uses it, otherwise archived
 * and its budget dropped, so past expenses keep their category.
 */
export async function removeCategoryRow(id: string): Promise<"deleted" | "archived" | "missing"> {
  if (!isUuid(id)) return "missing";
  return withDb(async () => {
    try {
      const del = await sql`
        delete from categories
        where id = ${id} and not exists (select 1 from expenses where category_id = ${id})`;
      if (del.count === 1) return "deleted";
    } catch (e) {
      // An expense saved in between: the foreign key refuses the delete, so archive instead.
      if ((e as { code?: string }).code !== "23503") throw e;
    }
    const archived = await sql.begin(async (tx) => {
      const r = await tx`update categories set archived = true where id = ${id}`;
      await tx`delete from budgets where category_id = ${id}`;
      return r.count;
    });
    return archived === 1 ? "archived" : "missing";
  });
}

/** Set a category's monthly budget, or remove it with null. */
export async function setBudgetRow(categoryId: string, pesewas: number | null): Promise<void> {
  await withDb(async () => {
    if (pesewas === null) {
      await sql`delete from budgets where category_id = ${categoryId}`;
    } else {
      await sql`
        insert into budgets (category_id, monthly_limit_pesewas) values (${categoryId}, ${pesewas})
        on conflict (category_id) do update set monthly_limit_pesewas = excluded.monthly_limit_pesewas`;
    }
  });
}

/** Permanently delete expenses and income that have sat in "Recently deleted" longer than `days`. Returns how many. */
export async function purgeDeletedOlderThan(days: number): Promise<number> {
  return withDb(async () => {
    const e = await sql`delete from expenses where deleted_at < now() - make_interval(days => ${days})`;
    const i = await sql`delete from income where deleted_at < now() - make_interval(days => ${days})`;
    return e.count + i.count;
  });
}

/**
 * Hide or unhide a member. Refuses to hide the last visible member, which would leave
 * the name picker empty and lock everyone out.
 */
export async function setMemberActiveRow(id: string, active: boolean, q: Queryable = sql): Promise<"ok" | "last" | "missing"> {
  if (!isUuid(id)) return "missing";
  const run = async () => {
    const r = active
      ? await q`update members set active = true where id = ${id}`
      : await q`
          update members set active = false
          where id = ${id} and exists (select 1 from members where active and id <> ${id})`;
    if (r.count === 1) return "ok" as const;
    const [found] = await q<{ n: number }[]>`select count(*)::int n from members where id = ${id}`;
    return found.n === 0 ? ("missing" as const) : ("last" as const);
  };
  return q === sql ? withDb(run) : run();
}

// ---- Income ---------------------------------------------------------------------------------

type IncomeDbRow = {
  id: string;
  description: string;
  amount_pesewas: number;
  source_id: string;
  received_date: ISODate;
  recorded_by: string;
  received_by: string | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
  updated_by: string | null;
  deleted_at: Date | null;
};

function toIncome(r: IncomeDbRow): Income {
  return {
    id: r.id,
    description: r.description,
    amountPesewas: r.amount_pesewas,
    sourceId: r.source_id,
    receivedDate: r.received_date,
    recordedBy: r.recorded_by,
    receivedBy: r.received_by,
    notes: r.notes,
    createdAt: iso(r.created_at)!,
    updatedAt: iso(r.updated_at)!,
    updatedBy: r.updated_by,
    deletedAt: iso(r.deleted_at),
  };
}

export async function listIncomeSources(opts?: { includeArchived?: boolean }): Promise<IncomeSource[]> {
  return withDb(async () => {
    const rows = await sql<{ id: string; name: string; color: string; icon: string; sort_order: number; archived: boolean }[]>`
      select id, name, color, icon, sort_order, archived from income_sources
      ${opts?.includeArchived ? sql`` : sql`where not archived`}
      order by sort_order, lower(name)`;
    return rows.map((r) => ({ id: r.id, name: r.name, color: r.color, icon: r.icon, sortOrder: r.sort_order, archived: r.archived }));
  });
}

export async function getIncome(id: string): Promise<Income | null> {
  return withDb(async () => {
    if (!isUuid(id)) return null;
    const rows = await sql<IncomeDbRow[]>`select * from income where id = ${id}`;
    return rows[0] ? toIncome(rows[0]) : null;
  });
}

export type IncomeFilter = {
  range?: DateRange;
  sourceId?: string;
  /** Matches who recorded it or who received it. */
  memberId?: string;
  search?: string;
  deleted?: "exclude" | "only" | "include";
  limit?: number;
};

export async function listIncome(f: IncomeFilter = {}): Promise<Income[]> {
  return withDb(async () => {
    const deleted = f.deleted ?? "exclude";
    const search = f.search?.trim();
    const rows = await sql<IncomeDbRow[]>`
      select * from income
      where true
      ${deleted === "exclude" ? sql`and deleted_at is null` : deleted === "only" ? sql`and deleted_at is not null` : sql``}
      ${f.range ? sql`and received_date between ${f.range.from} and ${f.range.to}` : sql``}
      ${isUuid(f.sourceId) ? sql`and source_id = ${f.sourceId}` : sql``}
      ${isUuid(f.memberId) ? sql`and (recorded_by = ${f.memberId} or received_by = ${f.memberId})` : sql``}
      ${search ? sql`and description ilike ${"%" + escapeLike(search) + "%"} escape '\\'` : sql``}
      order by ${deleted === "only" ? sql`deleted_at desc` : sql`received_date desc, created_at desc`}
      ${f.limit ? sql`limit ${f.limit}` : sql``}`;
    return rows.map(toIncome);
  });
}

export async function allTimeIncomeTotal(): Promise<number> {
  return withDb(async () => {
    const [r] = await sql<{ total: number }[]>`
      select coalesce(sum(amount_pesewas), 0)::bigint as total from income where deleted_at is null`;
    return r.total;
  });
}

export type NewIncome = {
  clientRequestId: string;
  description: string;
  amountPesewas: number;
  sourceId: string;
  receivedDate: ISODate;
  recordedBy: string;
  receivedBy: string | null;
  notes: string | null;
};

/** Insert once per clientRequestId, like insertExpenseOnce: a retry never adds a second row. */
export async function insertIncomeOnce(e: NewIncome): Promise<InsertOutcome> {
  return withDb(async () => {
    const inserted = await sql<{ id: string }[]>`
      insert into income (client_request_id, description, amount_pesewas, source_id, received_date,
                          recorded_by, received_by, notes, updated_by)
      values (${e.clientRequestId}, ${e.description}, ${e.amountPesewas}, ${e.sourceId}, ${e.receivedDate},
              ${e.recordedBy}, ${e.receivedBy}, ${e.notes}, ${e.recordedBy})
      on conflict (client_request_id) do nothing
      returning id`;
    if (inserted.length === 1) return { id: inserted[0].id, outcome: "inserted", storedAmountPesewas: e.amountPesewas };
    const [r] = await sql<IncomeDbRow[]>`select * from income where client_request_id = ${e.clientRequestId}`;
    const stored = toIncome(r);
    const same =
      stored.description === e.description &&
      stored.amountPesewas === e.amountPesewas &&
      stored.sourceId === e.sourceId &&
      stored.receivedDate === e.receivedDate &&
      stored.recordedBy === e.recordedBy &&
      stored.receivedBy === e.receivedBy &&
      stored.notes === e.notes;
    return { id: stored.id, outcome: same ? "same" : "different", storedAmountPesewas: stored.amountPesewas };
  });
}

/** Remove an income source: deleted when no income (live or deleted) uses it, otherwise archived. */
export async function removeIncomeSourceRow(id: string): Promise<"deleted" | "archived" | "missing"> {
  if (!isUuid(id)) return "missing";
  return withDb(async () => {
    try {
      const del = await sql`
        delete from income_sources
        where id = ${id} and not exists (select 1 from income where source_id = ${id})`;
      if (del.count === 1) return "deleted";
    } catch (e) {
      if ((e as { code?: string }).code !== "23503") throw e;
    }
    const r = await sql`update income_sources set archived = true where id = ${id}`;
    return r.count === 1 ? "archived" : "missing";
  });
}

export async function setOpeningBalanceRow(pesewas: number): Promise<boolean> {
  return withDb(async () => {
    const r = await sql`update family_settings set opening_balance_pesewas = ${pesewas} where id = 1`;
    return r.count === 1;
  });
}
