import { redis } from "@/lib/redis";
import type { NextRequest } from "next/server";

// Rate limit configuration
type RateLimitConfig = {
  maxRequests: number; // Maximum requests per window
  windowInSeconds: number; // Time window in seconds
};

// Used without Redis. It counts per server process, which is enough to run locally.
const memoryWindows = new Map<string, { count: number; expiresAt: number }>();

function countInMemory(key: string, windowInSeconds: number) {
  const now = Date.now();
  if (memoryWindows.size > 1000) {
    for (const [k, window] of memoryWindows) {
      if (window.expiresAt <= now) memoryWindows.delete(k);
    }
  }
  let window = memoryWindows.get(key);
  if (!window || window.expiresAt <= now) {
    window = { count: 0, expiresAt: now + windowInSeconds * 1000 };
    memoryWindows.set(key, window);
  }
  window.count++;
  return { count: window.count, ttl: Math.ceil((window.expiresAt - now) / 1000) };
}

async function countRequest(key: string, windowInSeconds: number) {
  if (redis) {
    try {
      const count = await redis.incr(key);
      let ttl = await redis.ttl(key);
      if (ttl < 0) {
        await redis.expire(key, windowInSeconds);
        ttl = windowInSeconds;
      }
      return { count, ttl };
    } catch (error) {
      console.warn("Redis rate limit failed, counting in memory:", (error as Error).message);
    }
  }
  return countInMemory(key, windowInSeconds);
}

export async function rateLimit(
  req: NextRequest,
  config: RateLimitConfig = { maxRequests: 10, windowInSeconds: 60 }
): Promise<{ success: boolean; limit: number; remaining: number; reset: number }> {
  // Get IP address from request headers
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0] : req.headers.get("x-real-ip") || "anonymous";

  const { count, ttl } = await countRequest(`rate-limit:ai:${ip}`, config.windowInSeconds);

  return {
    success: count <= config.maxRequests,
    limit: config.maxRequests,
    remaining: Math.max(0, config.maxRequests - count),
    reset: Math.floor(Date.now() / 1000) + ttl,
  };
}
