type Bucket = { reset: number; count: number };

const buckets = new Map<string, Bucket>();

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
