import { describe, expect, it } from "vitest";
import { withConnectionRetry } from "@/lib/retry";

const closed = () => Object.assign(new Error("write CONNECTION_CLOSED"), { code: "CONNECTION_CLOSED" });

describe("withConnectionRetry", () => {
  it("retries once when the connection was closed under us", async () => {
    let calls = 0;
    const result = await withConnectionRetry(async () => {
      calls++;
      if (calls === 1) throw closed();
      return "ok";
    });
    expect(result).toBe("ok");
    expect(calls).toBe(2);
  });

  it("also retries on ECONNRESET", async () => {
    let calls = 0;
    await withConnectionRetry(async () => {
      calls++;
      if (calls === 1) throw Object.assign(new Error("read ECONNRESET"), { code: "ECONNRESET" });
    });
    expect(calls).toBe(2);
  });

  it("does not retry other errors, and gives up after one retry", async () => {
    let calls = 0;
    await expect(
      withConnectionRetry(async () => {
        calls++;
        throw Object.assign(new Error("check violation"), { code: "23514" });
      }),
    ).rejects.toThrow("check violation");
    expect(calls).toBe(1);

    calls = 0;
    await expect(
      withConnectionRetry(async () => {
        calls++;
        throw closed();
      }),
    ).rejects.toThrow("CONNECTION_CLOSED");
    expect(calls).toBe(2);
  });
});

describe("withConnectionRetry timeouts", () => {
  it("treats a hung query as a dead connection: resets and retries once", async () => {
    let calls = 0;
    let resets = 0;
    const result = await withConnectionRetry(
      () => {
        calls++;
        return calls === 1 ? new Promise<string>(() => {}) : Promise.resolve("fresh");
      },
      { timeoutMs: 30, onStale: async () => void resets++ },
    );
    expect(result).toBe("fresh");
    expect(calls).toBe(2);
    expect(resets).toBe(1);
  });

  it("calls onStale before retrying a closed connection", async () => {
    let resets = 0;
    let calls = 0;
    await withConnectionRetry(
      async () => {
        calls++;
        if (calls === 1) throw closed();
      },
      { onStale: async () => void resets++ },
    );
    expect(resets).toBe(1);
  });
});
