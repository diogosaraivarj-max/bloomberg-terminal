import { redis } from "./redis";

interface Entry<T> {
  value: T;
  fetchedAt: number;
}

export interface CacheResult<T> {
  value: T;
  /** True when the source failed and this is the last value it returned. */
  stale: boolean;
}

interface CacheOptions {
  ttlMs: number;
  /** How long an old value may still be served, flagged as stale, if the source fails. */
  maxStaleMs: number;
}

// After a failure, wait before asking the source again.
const FAILURE_BACKOFF_MS = 15_000;
const MAX_ENTRIES = 500;

interface CacheStore {
  entries: Map<string, Entry<unknown>>;
  inFlight: Map<string, Promise<CacheResult<unknown> | null>>;
  failures: Map<string, number>;
}

// Kept on globalThis so all routes, and dev reloads, share one cache.
const globalStore = globalThis as typeof globalThis & { __terminalCache?: CacheStore };
if (!globalStore.__terminalCache) {
  globalStore.__terminalCache = { entries: new Map(), inFlight: new Map(), failures: new Map() };
}
const { entries, inFlight, failures } = globalStore.__terminalCache;

function remember(key: string, entry: Entry<unknown>) {
  entries.delete(key);
  entries.set(key, entry);
  if (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest !== undefined) entries.delete(oldest);
  }
}

async function readRedis<T>(key: string): Promise<Entry<T> | null> {
  if (!redis) return null;
  try {
    return await redis.get<Entry<T>>(key);
  } catch (error) {
    console.warn("Redis read failed, using memory cache:", (error as Error).message);
    return null;
  }
}

async function writeRedis(key: string, entry: Entry<unknown>, ttlMs: number) {
  if (!redis) return;
  try {
    await redis.set(key, entry, { px: ttlMs });
  } catch (error) {
    console.warn("Redis write failed, using memory cache:", (error as Error).message);
  }
}

/** Returns the cached value or loads it. Returns null if there is no real value to give. */
export async function cached<T>(
  key: string,
  { ttlMs, maxStaleMs }: CacheOptions,
  load: () => Promise<T>
): Promise<CacheResult<T> | null> {
  const isFresh = (entry: Entry<T>) => Date.now() - entry.fetchedAt < ttlMs;

  const local = entries.get(key) as Entry<T> | undefined;
  if (local && isFresh(local)) return { value: local.value, stale: false };

  const pending = inFlight.get(key);
  if (pending) return pending as Promise<CacheResult<T> | null>;

  const run = async (): Promise<CacheResult<T> | null> => {
    const shared = await readRedis<T>(key);
    if (shared && isFresh(shared)) {
      remember(key, shared);
      return { value: shared.value, stale: false };
    }

    if (Date.now() - (failures.get(key) ?? 0) >= FAILURE_BACKOFF_MS) {
      try {
        const entry = { value: await load(), fetchedAt: Date.now() };
        failures.delete(key);
        remember(key, entry);
        await writeRedis(key, entry, ttlMs + maxStaleMs);
        return { value: entry.value, stale: false };
      } catch (error) {
        if (failures.size > MAX_ENTRIES) failures.clear();
        failures.set(key, Date.now());
        console.warn(`Could not load ${key}:`, (error as Error).message);
      }
    }

    const last = [local, shared]
      .filter((entry): entry is Entry<T> => !!entry)
      .sort((a, b) => b.fetchedAt - a.fetchedAt)[0];
    return last && Date.now() - last.fetchedAt < ttlMs + maxStaleMs
      ? { value: last.value, stale: true }
      : null;
  };

  const promise = run().finally(() => inFlight.delete(key));
  inFlight.set(key, promise);
  return promise;
}
