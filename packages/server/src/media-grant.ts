import { isIP } from "node:net";
import { ProviderRequestError } from "./errors";
import { isBlockedAddress } from "./egress";
import { randomToken, sha256 } from "./ids";
import { redisConnect } from "./redis";

const grantPrefix = "media:grant:";

export async function issuePublicMediaUrl(path: string, mime: string): Promise<string> {
  const base = publicWebOrigin();
  const token = randomToken(24);
  const redis = await redisConnect();
  await redis.set(grantPrefix + sha256(token), JSON.stringify({ path, mime }), "EX", 15 * 60);
  return `${base}/backend/v1/public/media/${token}`;
}

export async function readMediaGrant(token: string): Promise<{ path: string; mime: string } | null> {
  if (!/^[a-f0-9]{32,128}$/.test(token)) return null;
  try {
    const redis = await redisConnect();
    const raw = await redis.get(grantPrefix + sha256(token));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { path?: unknown; mime?: unknown };
    if (typeof parsed.path !== "string" || typeof parsed.mime !== "string") return null;
    return { path: parsed.path, mime: parsed.mime };
  } catch {
    return null;
  }
}

function publicWebOrigin(): string {
  const raw = process.env.APP_URL ?? "";
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ProviderRequestError({
      code: "MEDIA_URL",
      reason: "This network downloads the image from a public https address, and APP_URL is not a URL.",
      fix: "Set APP_URL to the public https address of the desk, then submit the draft again.",
      retry: "terminal",
      reachedNetwork: false,
    });
  }
  const host = url.hostname.toLowerCase();
  const literal = isIP(host);
  const privateHost =
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    (literal !== 0 && isBlockedAddress(host, { allowLoopback: false, allowPrivate: false }));
  if (url.protocol !== "https:" || privateHost) {
    throw new ProviderRequestError({
      code: "MEDIA_URL",
      reason: "This network has to download the file from a public https address. The desk address is not public, so nothing was sent.",
      fix: "Set APP_URL to the public https address of the desk. Localhost and private networks cannot host the file for Instagram, Threads, or TikTok photos.",
      retry: "terminal",
      reachedNetwork: false,
    });
  }
  return url.origin;
}
