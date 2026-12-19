import { describe, expect, mock, test } from "bun:test";

import { checkRateLimit, type RateLimitStore } from "./rate-limit";

/** An in-memory stand-in for the Redis commands the limiter uses. */
function memoryStore() {
  const counts = new Map<string, number>();
  const store = {
    incr: mock(async (key: string) => {
      const next = (counts.get(key) ?? 0) + 1;
      counts.set(key, next);
      return next;
    }),
    expire: mock(async (_key: string, _seconds: number) => 1),
  } satisfies RateLimitStore;
  return store;
}

const HOUR = 60 * 60;
// 10:15 into an hour-aligned window.
const NOW = Date.UTC(2026, 0, 1, 10, 15, 0);
const options = {
  name: "recipe-drafts",
  id: "user-1",
  limit: 3,
  windowSeconds: HOUR,
  now: NOW,
};

describe("checkRateLimit", () => {
  test("allows up to the limit, then refuses until the window ends", async () => {
    const store = memoryStore();
    for (let i = 0; i < 3; i++) {
      expect(await checkRateLimit(store, options)).toEqual({ allowed: true });
    }
    expect(await checkRateLimit(store, options)).toEqual({
      allowed: false,
      retryAfterSeconds: 45 * 60,
    });
  });

  test("sets the expiry once, on the window's first request", async () => {
    const store = memoryStore();
    await checkRateLimit(store, options);
    await checkRateLimit(store, options);
    expect(store.expire).toHaveBeenCalledTimes(1);
    const [key, seconds] = store.expire.mock.calls[0]!;
    expect(key).toStartWith("kk-rate:recipe-drafts:user-1:");
    expect(seconds).toBeGreaterThanOrEqual(HOUR);
  });

  test("counts each user separately", async () => {
    const store = memoryStore();
    for (let i = 0; i < 4; i++) await checkRateLimit(store, options);
    expect(
      await checkRateLimit(store, { ...options, id: "user-2" }),
    ).toEqual({ allowed: true });
  });

  test("starts a fresh count in the next window", async () => {
    const store = memoryStore();
    for (let i = 0; i < 4; i++) await checkRateLimit(store, options);
    expect(
      await checkRateLimit(store, { ...options, now: NOW + HOUR * 1000 }),
    ).toEqual({ allowed: true });
  });

  test("fails open without a store", async () => {
    expect(await checkRateLimit(null, options)).toEqual({ allowed: true });
  });

  test("fails open when Redis errors", async () => {
    const warn = mock(() => {});
    const originalWarn = console.warn;
    console.warn = warn;
    try {
      const store: RateLimitStore = {
        incr: async () => {
          throw new Error("Stream isn't writeable");
        },
        expire: async () => 1,
      };
      expect(await checkRateLimit(store, options)).toEqual({ allowed: true });
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      console.warn = originalWarn;
    }
  });
});
