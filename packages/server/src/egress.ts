import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

export class EgressError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EgressError";
  }
}

export type EgressPolicy = {
  allowLoopback: boolean;
  allowPrivate: boolean;
  httpsOnly: boolean;
};

const privateNets = new BlockList();
privateNets.addSubnet("0.0.0.0", 8, "ipv4");
privateNets.addSubnet("10.0.0.0", 8, "ipv4");
privateNets.addSubnet("127.0.0.0", 8, "ipv4");
privateNets.addSubnet("169.254.0.0", 16, "ipv4");
privateNets.addSubnet("172.16.0.0", 12, "ipv4");
privateNets.addSubnet("192.168.0.0", 16, "ipv4");
privateNets.addSubnet("100.64.0.0", 10, "ipv4");
privateNets.addSubnet("192.0.0.0", 24, "ipv4");
privateNets.addSubnet("198.18.0.0", 15, "ipv4");
privateNets.addSubnet("224.0.0.0", 4, "ipv4");
privateNets.addAddress("255.255.255.255", "ipv4");
privateNets.addAddress("::1", "ipv6");
privateNets.addSubnet("fc00::", 7, "ipv6");
privateNets.addSubnet("fe80::", 10, "ipv6");

export function policyFor(kind: "webhook" | "provider" | "model"): EgressPolicy {
  if (kind === "webhook") {
    const relaxed = process.env.ALLOW_PRIVATE_WEBHOOKS === "true" || process.env.NODE_ENV === "test";
    return { allowLoopback: relaxed, allowPrivate: relaxed, httpsOnly: !relaxed };
  }
  if (kind === "model") {
    return { allowLoopback: true, allowPrivate: process.env.ALLOW_PRIVATE_LLM === "true", httpsOnly: false };
  }
  const relaxed = process.env.ALLOW_PRIVATE_PROVIDERS === "true" || process.env.NODE_ENV === "test";
  return { allowLoopback: relaxed, allowPrivate: relaxed, httpsOnly: !relaxed };
}

export function normalizeIp(ip: string): string {
  const lower = ip.toLowerCase();
  if (lower.startsWith("::ffff:")) {
    const mapped = lower.slice("::ffff:".length);
    if (isIP(mapped) === 4) return mapped;
  }
  return lower;
}

export function isBlockedAddress(ip: string, policy: Pick<EgressPolicy, "allowLoopback" | "allowPrivate">): boolean {
  const normalized = normalizeIp(ip);
  const version = isIP(normalized);
  if (version === 0) return true;
  const linkLocal = normalized.startsWith("169.254.") || normalized.startsWith("fe80:");
  if (linkLocal) return true;
  const loopback = normalized === "::1" || normalized.startsWith("127.") || normalized === "0.0.0.0";
  if (loopback) return !policy.allowLoopback;
  if (policy.allowPrivate) return false;
  return privateNets.check(normalized, version === 6 ? "ipv6" : "ipv4");
}

function blockedHostname(hostname: string, policy: EgressPolicy): boolean {
  const host = hostname.toLowerCase().replace(/\.+$/, "");
  if (host === "localhost" || host.endsWith(".localhost")) return !policy.allowLoopback;
  if (host === "metadata.google.internal" || host === "metadata.internal" || host.endsWith(".metadata.google.internal")) return true;
  if (!policy.allowPrivate && (host === "host.docker.internal" || host.endsWith(".internal") || host === "kubernetes.default")) return true;
  return false;
}

export async function assertEgressUrl(raw: string, policy: EgressPolicy): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new EgressError("That URL is not valid.");
  }
  if (url.username || url.password) throw new EgressError("URLs with a username or password are refused.");
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new EgressError("Only http and https URLs are allowed.");
  const loopbackHost = url.hostname === "localhost" || url.hostname.endsWith(".localhost") || isIP(url.hostname) === 4 && url.hostname.startsWith("127.");
  if (url.protocol === "http:" && policy.httpsOnly && !(policy.allowLoopback && loopbackHost)) {
    throw new EgressError("This URL has to be https.");
  }
  if (blockedHostname(url.hostname, policy)) throw new EgressError("That host is not allowed.");
  const literal = isIP(url.hostname);
  const addresses = literal ? [url.hostname] : (await lookup(url.hostname, { all: true, verbatim: true })).map((row) => row.address);
  if (!addresses.length) throw new EgressError("That host did not resolve.");
  if (addresses.some((address) => isBlockedAddress(address, policy))) {
    throw new EgressError("That address is private or link-local, so the request was refused.");
  }
  return url;
}

export async function safeFetch(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  kind: "webhook" | "provider" | "model",
): Promise<Response> {
  const policy = policyFor(kind);
  await assertEgressUrl(url, policy);
  let current = url;
  const headers = new Headers(init.headers);
  for (let hop = 0; hop < 3; hop += 1) {
    const response = await fetchImpl(current, { ...init, headers, redirect: "manual" });
    if (response.status < 300 || response.status >= 400) return response;
    const location = response.headers.get("location");
    if (!location) return response;
    const next = new URL(location, current);
    if (next.origin !== new URL(current).origin) throw new EgressError("Refused a redirect to a different host.");
    await assertEgressUrl(next.toString(), policy);
    current = next.toString();
  }
  throw new EgressError("Too many redirects.");
}
