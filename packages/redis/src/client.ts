import Redis from "ioredis";

let client: Redis | null | undefined;

/**
 * The server's one ioredis client, shared by Better Auth's secondary storage
 * and rate limits, or `null` when `REDIS_URL` is unset. Created on first use.
 * It fails fast instead of queuing commands while Redis is down, so callers
 * must catch errors and carry on without Redis.
 */
export function getRedis(): Redis | null {
  if (client === undefined) {
    const url = process.env.REDIS_URL?.trim();
    client = url ? createRedis(url) : null;
  }
  return client;
}

function createRedis(url: string): Redis {
  const redis = new Redis(url, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 3_000,
  });
  redis.on("error", (err) => console.warn("[redis]", err));
  return redis;
}

/**
 * {@link getRedis}, connected. With the offline queue off, a command sent
 * before the connection is up fails, so this waits for it (at most
 * `timeoutMs`). Returns `null`, after a warning, when Redis is unset or
 * doesn't come up in time.
 */
export async function getConnectedRedis(
  timeoutMs = 1_000,
): Promise<Redis | null> {
  const redis = getRedis();
  if (!redis || redis.status === "ready") return redis;
  try {
    await whenReady(redis, timeoutMs);
    return redis;
  } catch (err) {
    console.warn("[redis] not ready:", err);
    return null;
  }
}

function whenReady(redis: Redis, timeoutMs: number): Promise<void> {
  if (redis.status === "wait") redis.connect().catch(() => {});
  return new Promise((resolve, reject) => {
    const done = (err?: Error) => {
      clearTimeout(timer);
      redis.off("ready", onReady);
      redis.off("end", onEnd);
      if (err) reject(err);
      else resolve();
    };
    const onReady = () => done();
    const onEnd = () => done(new Error("connection closed"));
    const timer = setTimeout(
      () => done(new Error(`no connection after ${timeoutMs} ms`)),
      timeoutMs,
    );
    redis.once("ready", onReady);
    redis.once("end", onEnd);
  });
}
