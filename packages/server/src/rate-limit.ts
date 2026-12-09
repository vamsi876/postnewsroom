import { redisConnect } from "./redis";

type Bucket = { reset: number; count: number };

const buckets = new Map<string, Bucket>();

export class RateLimitUnavailable extends Error {
  constructor() {
    super("The rate limiter is unreachable.");
    this.name = "RateLimitUnavailable";
  }
}

export function memoryHit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): { ok: boolean; remaining: number; reset: number } {
  const current = buckets.get(key);
  if (!current || current.reset <= now) {
    const reset = now + windowMs;
    buckets.set(key, { reset, count: 1 });
    return { ok: true, remaining: Math.max(0, limit - 1), reset };
  }
  if (current.count >= limit) return { ok: false, remaining: 0, reset: current.reset };
  current.count += 1;
  return { ok: true, remaining: Math.max(0, limit - current.count), reset: current.reset };
}

export function resetMemoryLimiter(): void {
  buckets.clear();
}

const windowScript = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {current, ttl}
`;

/** Shared window counter. Every API process uses the same Redis key. */
export async function rateHit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): Promise<{ ok: boolean; remaining: number; reset: number }> {
  try {
    const redis = await redisConnect();
    const result = (await redis.eval(windowScript, 1, `rl:${key}`, String(windowMs))) as [number, number];
    const current = Number(result[0]);
    const ttl = Number(result[1]);
    const reset = now + Math.max(0, ttl);
    return { ok: current <= limit, remaining: Math.max(0, limit - current), reset };
  } catch {
    throw new RateLimitUnavailable();
  }
}
