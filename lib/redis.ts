import { Redis } from "@upstash/redis";

// KV_* names are what Vercel's Upstash integration sets.
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

/** Redis is optional: null when it is not configured, and callers fall back to memory. */
export const redis: Redis | null =
  url?.startsWith("https://") && token
    ? new Redis({ url, token, retry: { retries: 1, backoff: () => 100 } })
    : null;
