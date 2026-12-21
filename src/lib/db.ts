import "server-only";
import postgres from "postgres";
import { withConnectionRetry } from "./retry";

/**
 * The only place the app talks to the database. Server-side only: the
 * connection string never reaches the browser.
 */
function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return postgres(url, {
    // Use Supabase's *session* pooler (port 5432). postgres.js queues extra
    // queries on busy connections, which hangs on the transaction pooler (6543).
    prepare: false,
    max: 3,
    idle_timeout: 10,
    connect_timeout: 15,
    types: {
      // bigint (pesewas) as a JS number; amounts are far below 2^53.
      bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
      // Keep DATE columns as plain 'yyyy-MM-dd' strings (no timezone shifts).
      // Own key, so the driver's default timestamp handling stays intact.
      calendarDate: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
    },
  });
}

export type Sql = ReturnType<typeof createClient>;
/** The client or a transaction from sql.begin: both run tagged queries. */
type SqlTypes = Sql extends postgres.Sql<infer T> ? T : never;
export type Queryable = Sql | postgres.TransactionSql<SqlTypes>;

const globalForDb = globalThis as unknown as { __fetSql?: Sql; __fetGeneration?: number };

/** Lazily created so importing this module never needs the env var. */
export const sql: Sql = new Proxy((() => {}) as unknown as Sql, {
  get(_t, prop) {
    globalForDb.__fetSql ??= createClient();
    return Reflect.get(globalForDb.__fetSql, prop);
  },
  apply(_t, _this, args) {
    globalForDb.__fetSql ??= createClient();
    return Reflect.apply(globalForDb.__fetSql as unknown as (...a: unknown[]) => unknown, undefined, args);
  },
});

const generation = () => globalForDb.__fetGeneration ?? 0;

/**
 * Drop every pooled connection (e.g. after they went stale) so the next query
 * opens fresh ones. Only the first caller that saw pool `seenGeneration` fail
 * replaces it; parallel callers then just retry on the new pool.
 */
export async function resetDb(seenGeneration: number): Promise<void> {
  if (seenGeneration !== generation()) return;
  globalForDb.__fetGeneration = generation() + 1;
  const old = globalForDb.__fetSql;
  globalForDb.__fetSql = undefined;
  if (old) await old.end({ timeout: 0 }).catch(() => {});
}

/** Run a read (or idempotent write), recovering once from dead or stuck connections. */
export function withDb<T>(fn: () => Promise<T>): Promise<T> {
  const seen = generation();
  return withConnectionRetry(fn, { onStale: () => resetDb(seen) });
}
