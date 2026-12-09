import Redis from "ioredis";

let client: Redis | null = null;

export function redisClient(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!client) {
    client = new Redis(url, {
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
      lazyConnect: true,
      connectTimeout: 2_000,
    });
    client.on("error", () => {
      // Callers treat a failed command as unavailable. Swallow the socket error so a blip does not crash the process.
    });
  }
  return client;
}

export async function redisConnect(): Promise<Redis> {
  const redis = redisClient();
  if (!redis) throw new Error("REDIS_URL is not set.");
  if (redis.status === "wait") await redis.connect();
  return redis;
}
