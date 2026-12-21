const RETRYABLE = new Set(["CONNECTION_CLOSED", "CONNECTION_ENDED", "CONNECTION_DESTROYED", "ECONNRESET", "EPIPE", "QUERY_TIMEOUT"]);

function isStaleConnection(e: unknown): boolean {
  return typeof e === "object" && e !== null && RETRYABLE.has((e as { code?: string }).code ?? "");
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error(`Query took longer than ${ms}ms`), { code: "QUERY_TIMEOUT" })), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

export type RetryOptions = {
  /** A query slower than this is treated as stuck on a dead connection. */
  timeoutMs?: number;
  /** Called before the retry, e.g. to throw away the connection pool. */
  onStale?: () => Promise<void>;
};

/**
 * Run a database call, retrying once if a pooled connection turned out to be
 * dead or stuck (e.g. after the server slept). Only for reads and idempotent writes.
 */
export async function withConnectionRetry<T>(fn: () => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 10_000;
  try {
    return await withTimeout(fn(), timeoutMs);
  } catch (e) {
    if (!isStaleConnection(e)) throw e;
    await opts.onStale?.();
    return withTimeout(fn(), timeoutMs);
  }
}
