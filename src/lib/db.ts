import "server-only";
import postgres from "postgres";

/**
 * The only place the app talks to the database. Server-side only: the
 * connection string never reaches the browser.
 */
function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return postgres(url, {
    prepare: false, // required by the Supabase transaction pooler
    max: 5,
    idle_timeout: 20,
    connect_timeout: 15,
    types: {
      // bigint (pesewas) as a JS number; amounts are far below 2^53.
      bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
      // Keep DATE columns as plain 'yyyy-MM-dd' strings (no timezone shifts).
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
    },
  });
}

type Sql = ReturnType<typeof createClient>;

const globalForDb = globalThis as unknown as { __fetSql?: Sql };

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
