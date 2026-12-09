import http from "node:http";
import https from "node:https";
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

export type ResolvedAddress = { address: string; family: number };

type HostResolver = (hostname: string) => Promise<ResolvedAddress[]>;

async function defaultResolver(hostname: string): Promise<ResolvedAddress[]> {
  const literal = isIP(hostname);
  if (literal) return [{ address: hostname, family: literal }];
  const rows = await lookup(hostname, { all: true, verbatim: true });
  return rows.map((row) => ({ address: row.address, family: row.family }));
}

let hostResolver: HostResolver = defaultResolver;

const nativeFetch = globalThis.fetch;

/** Tests inject a resolver. Production always uses DNS. */
export function setEgressResolver(resolver: HostResolver | null): void {
  hostResolver = resolver ?? defaultResolver;
}

export async function resolveEgress(raw: string, policy: EgressPolicy): Promise<{ url: URL; address: string }> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new EgressError("That URL is not valid.");
  }
  if (url.username || url.password) throw new EgressError("URLs with a username or password are refused.");
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new EgressError("Only http and https URLs are allowed.");
  const loopbackHost = url.hostname === "localhost" || url.hostname.endsWith(".localhost") || (isIP(url.hostname) === 4 && url.hostname.startsWith("127."));
  if (url.protocol === "http:" && policy.httpsOnly && !(policy.allowLoopback && loopbackHost)) {
    throw new EgressError("This URL has to be https.");
  }
  if (blockedHostname(url.hostname, policy)) throw new EgressError("That host is not allowed.");
  let rows: ResolvedAddress[];
  try {
    rows = await hostResolver(url.hostname);
  } catch {
    throw new EgressError("That host did not resolve.");
  }
  if (!rows.length) throw new EgressError("That host did not resolve.");
  if (rows.some((row) => isBlockedAddress(row.address, policy))) {
    throw new EgressError("That address is private or link-local, so the request was refused.");
  }
  const pinned = rows[0]!;
  return { url, address: normalizeIp(pinned.address) };
}

export async function assertEgressUrl(raw: string, policy: EgressPolicy): Promise<URL> {
  const resolved = await resolveEgress(raw, policy);
  return resolved.url;
}

function headerRecord(headers: Headers): Record<string, string> {
  const record: Record<string, string> = {};
  headers.forEach((value, key) => {
    record[key] = value;
  });
  return record;
}

function pinnedLookup(address: string): NonNullable<http.RequestOptions["lookup"]> {
  const family = isIP(address) === 6 ? 6 : 4;
  return (_hostname, options, callback) => {
    if (options.all) callback(null, [{ address, family }]);
    else callback(null, address, family);
  };
}

async function pinnedBody(body: RequestInit["body"], headers: Headers): Promise<Uint8Array | undefined> {
  if (body === undefined || body === null) return undefined;
  if (typeof body === "string") return Buffer.from(body);
  if (body instanceof Uint8Array) return body;
  if (typeof FormData !== "undefined" && body instanceof FormData) {
    const encoded = new Response(body);
    if (!headers.has("content-type")) {
      const contentType = encoded.headers.get("content-type");
      if (contentType) headers.set("content-type", contentType);
    }
    return new Uint8Array(await encoded.arrayBuffer());
  }
  throw new EgressError("This request body cannot be pinned to an address.");
}

function pinnedRequest(target: { url: URL; address: string }, init: RequestInit, body: Uint8Array | undefined): Promise<Response> {
  const lib = target.url.protocol === "https:" ? https : http;
  const headers = new Headers(init.headers);
  if (!headers.has("host")) headers.set("host", target.url.host);
  return new Promise((resolve, reject) => {
    const req = lib.request(
      {
        protocol: target.url.protocol,
        hostname: target.url.hostname,
        port: target.url.port || undefined,
        method: init.method ?? "GET",
        path: `${target.url.pathname}${target.url.search}`,
        headers: headerRecord(headers),
        servername: target.url.hostname,
        lookup: pinnedLookup(target.address),
      },
      (incoming) => {
        const chunks: Buffer[] = [];
        incoming.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
        incoming.on("end", () => {
          const responseHeaders = new Headers();
          for (const [key, value] of Object.entries(incoming.headers)) {
            if (value === undefined) continue;
            if (Array.isArray(value)) {
              for (const item of value) responseHeaders.append(key, item);
            } else responseHeaders.set(key, value);
          }
          resolve(new Response(Buffer.concat(chunks), { status: incoming.statusCode ?? 0, headers: responseHeaders }));
        });
      },
    );
    req.setTimeout(25_000, () => {
      req.destroy(new Error("The request timed out."));
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

export async function safeFetch(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  kind: "webhook" | "provider" | "model",
): Promise<Response> {
  const policy = policyFor(kind);
  const pin = fetchImpl === nativeFetch;
  let current = await resolveEgress(url, policy);
  const headers = new Headers(init.headers);
  for (let hop = 0; hop < 3; hop += 1) {
    const response = pin
      ? await pinnedRequest(current, { ...init, headers, redirect: "manual" }, await pinnedBody(init.body, headers))
      : await fetchImpl(current.url.toString(), { ...init, headers, redirect: "manual" });
    if (response.status < 300 || response.status >= 400) return response;
    const location = response.headers.get("location");
    if (!location) return response;
    const next = new URL(location, current.url);
    if (next.origin !== current.url.origin) throw new EgressError("Refused a redirect to a different host.");
    current = await resolveEgress(next.toString(), policy);
  }
  throw new EgressError("Too many redirects.");
}
