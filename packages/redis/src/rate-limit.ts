/** The Redis commands a fixed-window limit needs (ioredis's client fits). */
export interface RateLimitStore {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
}

export interface RateLimitOptions {
  /** Names the limit, e.g. `"recipe-drafts"`. */
  name: string;
  /** Whose limit it is, e.g. a user id. */
  id: string;
  /** Requests allowed per window. */
  limit: number;
  windowSeconds: number;
  /** For tests. Defaults to `Date.now()`. */
  now?: number;
}

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

/**
 * Counts one request against a fixed-window limit: one Redis key per id and
 * window, `INCR`ed per request and expiring when the window ends.
 *
 * Fails open: with no store, or when Redis errors, the request is allowed,
 * so a Redis outage never blocks the feature it guards.
 */
export async function checkRateLimit(
  store: RateLimitStore | null,
  { name, id, limit, windowSeconds, now = Date.now() }: RateLimitOptions,
): Promise<RateLimitResult> {
  if (!store) return { allowed: true };

  const windowMs = windowSeconds * 1000;
  const windowIndex = Math.floor(now / windowMs);
  const key = `kk-rate:${name}:${id}:${windowIndex}`;

  let count: number;
  try {
    count = await store.incr(key);
    if (count === 1) {
      // A little past the window's end, so a slow clock can't reset it early.
      await store.expire(key, windowSeconds + 60);
    }
  } catch (err) {
    console.warn(`[rate-limit] ${name}: Redis failed, allowing:`, err);
    return { allowed: true };
  }

  if (count <= limit) return { allowed: true };
  const windowEnd = (windowIndex + 1) * windowMs;
  return {
    allowed: false,
    retryAfterSeconds: Math.max(1, Math.ceil((windowEnd - now) / 1000)),
  };
}
