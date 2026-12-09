import { readFile } from "node:fs/promises";
import { assertInsideMediaRoot } from "./media";
import {
  blueskyLinkFacets,
  explainHttpFailure,
  explainNetworkDown,
  providerSpec,
  type ProviderId,
} from "@postnewsroom/shared";
import { ProviderRequestError } from "./errors";
import { EgressError, safeFetch } from "./egress";
import { blueskyRkey } from "./ids";
import { oauth1Header } from "./oauth1";
import { redisClient } from "./redis";

export type CredentialMap = Record<string, string>;

export type MediaFile = { bytes: Buffer; mime: string; alt: string };

export type PublishContext = {
  text: string;
  idempotencyKey: string;
  credentials: CredentialMap;
  media: MediaFile[];
  provider: string;
  handle: string;
  fetchImpl: typeof fetch;
};

export type LivePost = {
  externalId: string;
  permalink: string;
  live: boolean;
};

export type VerifiedAccount = {
  externalId: string;
  handle: string;
  displayName: string;
  expiresAt?: string;
};

export interface ProviderAdapter {
  id: string;
  canLookup: boolean;
  verifyCredentials(credentials: CredentialMap, fetchImpl: typeof fetch): Promise<VerifiedAccount>;
  findExisting(ctx: PublishContext): Promise<LivePost | null>;
  create(ctx: PublishContext): Promise<{ externalId: string; permalink?: string }>;
  confirmLive(ctx: PublishContext & { externalId: string }): Promise<LivePost>;
}

type Exchange = {
  status: number;
  text: string;
  json: unknown;
  headers: Headers;
};

export async function exchange(options: {
  fetchImpl: typeof fetch;
  providerLabel: string;
  url: string;
  method: string;
  headers?: Record<string, string>;
  body?: string | Buffer;
  tolerate?: number[];
}): Promise<Exchange> {
  let response: Response;
  try {
    const body = options.body;
    response = await safeFetch(
      options.fetchImpl,
      options.url,
      {
        method: options.method,
        headers: options.headers,
        body: typeof body === "string" || body === undefined ? body : new Uint8Array(body),
        signal: AbortSignal.timeout(25_000),
      },
      "provider",
    );
  } catch (error) {
    if (error instanceof EgressError) {
      throw new ProviderRequestError({
        code: "SSRF",
        reason: "That network address is not public, so nothing was sent.",
        fix: "Use the official host for this network. Private and link-local addresses are refused.",
        retry: "terminal",
        reachedNetwork: false,
      });
    }
    throw new ProviderRequestError(explainNetworkDown(options.providerLabel));
  }
  const text = await response.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  const tolerated = options.tolerate ?? [];
  if (response.status >= 400 && !tolerated.includes(response.status)) {
    const detail = detailFrom(json, text);
    throw new ProviderRequestError(
      explainHttpFailure({ providerLabel: options.providerLabel, status: response.status, detail }),
    );
  }
  return { status: response.status, text, json, headers: response.headers };
}

function detailFrom(json: unknown, text: string): string {
  if (json && typeof json === "object") {
    const record = json as Record<string, unknown>;
    const message = record.message ?? record.error_description ?? record.error ?? record.detail;
    if (typeof message === "string") return message;
  }
  return text.slice(0, 300);
}

function label(provider: string): string {
  return providerSpec(provider)?.label ?? provider;
}

function demoUrl(provider: string, externalId: string): string {
  return `https://demo.social/${provider}/${externalId}`;
}

const demoCreated = new Set<string>();
const demoCreates = new Map<string, number>();

const demoKey = (idempotencyKey: string) => `demo:publish:${idempotencyKey}`;

async function rememberDemo(idempotencyKey: string, externalId: string): Promise<"created" | "exists" | "local"> {
  demoCreated.add(idempotencyKey);
  const redis = redisClient();
  if (!redis) return "local";
  try {
    if (redis.status === "wait") await redis.connect();
    const set = await redis.set(demoKey(idempotencyKey), externalId, "EX", 7 * 24 * 60 * 60, "NX");
    return set === "OK" ? "created" : "exists";
  } catch {
    return "local";
  }
}

async function recallDemo(idempotencyKey: string): Promise<string | null> {
  if (demoCreated.has(idempotencyKey)) return `demo_${idempotencyKey}`;
  const redis = redisClient();
  if (!redis) return null;
  try {
    if (redis.status === "wait") await redis.connect();
    const value = await redis.get(demoKey(idempotencyKey));
    if (value) demoCreated.add(idempotencyKey);
    return value;
  } catch {
    return null;
  }
}

export function clearDemoMemory(): void {
  demoCreated.clear();
}

export async function resetDemoLedger(): Promise<void> {
  demoCreated.clear();
  demoCreates.clear();
  const redis = redisClient();
  if (!redis) return;
  try {
    if (redis.status === "wait") await redis.connect();
    const keys = await redis.keys("demo:publish:*");
    if (keys.length) await redis.del(...keys);
  } catch {
    // A missing Redis still clears this process. The next publish falls back to memory.
  }
}

export function demoCreateCount(idempotencyKey: string): number {
  return demoCreates.get(idempotencyKey) ?? 0;
}

export const demoAdapter: ProviderAdapter = {
  id: "demo",
  canLookup: true,
  async verifyCredentials(credentials) {
    const handle = credentials.handle || "demo";
    return { externalId: `demo:${handle}`, handle, displayName: credentials.displayName || handle };
  },
  async findExisting(ctx) {
    const externalId = await recallDemo(ctx.idempotencyKey);
    if (!externalId) return null;
    return { externalId, permalink: demoUrl(ctx.provider, externalId), live: !ctx.text.includes("[[unverified]]") };
  },
  async create(ctx) {
    const externalId = `demo_${ctx.idempotencyKey}`;
    if (!ctx.text.includes("[[fail]]")) {
      const remembered = await rememberDemo(ctx.idempotencyKey, externalId);
      if (remembered === "exists") {
        return { externalId, permalink: ctx.text.includes("[[unverified]]") ? undefined : demoUrl(ctx.provider, externalId) };
      }
    }
    demoCreates.set(ctx.idempotencyKey, (demoCreates.get(ctx.idempotencyKey) ?? 0) + 1);
    if (ctx.text.includes("[[fail]]")) {
      throw new ProviderRequestError({
        code: "DEMO_FAIL",
        reason: "The draft asked for a demo failure with [[fail]]. Nothing was published.",
        fix: "Remove the marker and submit the draft again.",
        retry: "terminal",
        reachedNetwork: false,
      });
    }
    demoCreated.add(ctx.idempotencyKey);
    if (ctx.text.includes("[[unverified]]")) return { externalId };
    return { externalId, permalink: demoUrl(ctx.provider, externalId) };
  },
  async confirmLive(ctx) {
    const externalId = ctx.externalId || `demo_${ctx.idempotencyKey}`;
    if (ctx.text.includes("[[unverified]]")) return { externalId, permalink: "", live: false };
    if (!demoCreated.has(ctx.idempotencyKey) && !ctx.externalId) {
      return { externalId: "", permalink: "", live: false };
    }
    return { externalId, permalink: demoUrl(ctx.provider, externalId), live: true };
  },
};

function stubAdapter(provider: ProviderId): ProviderAdapter {
  const name = label(provider);
  return {
    id: provider,
    canLookup: false,
    async verifyCredentials() {
      throw new ProviderRequestError({
        code: "STUB",
        reason: `${name} does not have a live adapter in this version, so an account cannot be connected for real yet.`,
        fix: "Use a demo account to rehearse the desk, or connect Bluesky, Mastodon, X, or LinkedIn.",
        retry: "terminal",
        reachedNetwork: false,
      });
    },
    async findExisting() {
      return null;
    },
    async create() {
      throw new ProviderRequestError({
        code: "STUB",
        reason: `The ${name} adapter is not built yet, so nothing was sent.`,
        fix: "Publish to Bluesky, Mastodon, X, or LinkedIn, or use a demo account of this network.",
        retry: "terminal",
        reachedNetwork: false,
      });
    },
    async confirmLive() {
      return { externalId: "", permalink: "", live: false };
    },
  };
}

async function bskySession(ctx: { credentials: CredentialMap; fetchImpl: typeof fetch }) {
  const service = (ctx.credentials.service || "https://bsky.social").replace(/\/$/, "");
  const result = await exchange({
    fetchImpl: ctx.fetchImpl,
    providerLabel: "Bluesky",
    url: `${service}/xrpc/com.atproto.server.createSession`,
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      identifier: ctx.credentials.identifier,
      password: ctx.credentials.appPassword,
    }),
  });
  const json = result.json as { accessJwt?: string; did?: string; handle?: string };
  if (!json?.accessJwt || !json.did || !json.handle) {
    throw new ProviderRequestError({
      code: "AUTH",
      reason: "Bluesky did not return a session.",
      fix: "Check the handle and app password.",
      retry: "terminal",
      reachedNetwork: true,
    });
  }
  return { service, accessJwt: json.accessJwt, did: json.did, handle: json.handle };
}

export const blueskyAdapter: ProviderAdapter = {
  id: "bluesky",
  canLookup: true,
  async verifyCredentials(credentials, fetchImpl) {
    const session = await bskySession({ credentials, fetchImpl });
    return { externalId: session.did, handle: session.handle, displayName: session.handle };
  },
  async findExisting(ctx) {
    const session = await bskySession(ctx);
    const rkey = blueskyRkey(ctx.idempotencyKey);
    const url = `${session.service}/xrpc/com.atproto.repo.getRecord?repo=${encodeURIComponent(session.did)}&collection=app.bsky.feed.post&rkey=${rkey}`;
    const result = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Bluesky",
      url,
      method: "GET",
      headers: { authorization: `Bearer ${session.accessJwt}` },
      tolerate: [400],
    });
    if (result.status === 400) return null;
    const uri = `at://${session.did}/app.bsky.feed.post/${rkey}`;
    return {
      externalId: uri,
      permalink: `https://bsky.app/profile/${session.handle}/post/${rkey}`,
      live: true,
    };
  },
  async create(ctx) {
    const session = await bskySession(ctx);
    const rkey = blueskyRkey(ctx.idempotencyKey);
    const record: Record<string, unknown> = {
      $type: "app.bsky.feed.post",
      text: ctx.text,
      createdAt: new Date().toISOString(),
    };
    const facets = blueskyLinkFacets(ctx.text);
    if (facets.length) record.facets = facets;
    if (ctx.media.length) {
      const images = [];
      for (const file of ctx.media.slice(0, 4)) {
        const uploaded = await exchange({
          fetchImpl: ctx.fetchImpl,
          providerLabel: "Bluesky",
          url: `${session.service}/xrpc/com.atproto.repo.uploadBlob`,
          method: "POST",
          headers: {
            authorization: `Bearer ${session.accessJwt}`,
            "content-type": file.mime,
          },
          body: file.bytes,
        });
        const blob = (uploaded.json as { blob?: unknown } | null)?.blob;
        if (!blob) {
          throw new ProviderRequestError({
            code: "MEDIA",
            reason: "Bluesky accepted the request but did not return an image blob.",
            fix: "Try a smaller JPEG or PNG.",
            retry: "ambiguous",
            reachedNetwork: true,
          });
        }
        images.push({ alt: file.alt || "", image: blob });
      }
      record.embed = { $type: "app.bsky.embed.images", images };
    }
    const created = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Bluesky",
      url: `${session.service}/xrpc/com.atproto.repo.createRecord`,
      method: "POST",
      headers: {
        authorization: `Bearer ${session.accessJwt}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        repo: session.did,
        collection: "app.bsky.feed.post",
        rkey,
        record,
      }),
    });
    const uri = (created.json as { uri?: string } | null)?.uri ?? `at://${session.did}/app.bsky.feed.post/${rkey}`;
    return { externalId: uri, permalink: `https://bsky.app/profile/${session.handle}/post/${rkey}` };
  },
  async confirmLive(ctx) {
    const found = await blueskyAdapter.findExisting(ctx);
    if (!found) return { externalId: ctx.externalId, permalink: "", live: false };
    return found;
  },
};

export const mastodonAdapter: ProviderAdapter = {
  id: "mastodon",
  canLookup: false,
  async verifyCredentials(credentials, fetchImpl) {
    const base = (credentials.instanceUrl ?? "").replace(/\/$/, "");
    const result = await exchange({
      fetchImpl,
      providerLabel: "Mastodon",
      url: `${base}/api/v1/accounts/verify_credentials`,
      method: "GET",
      headers: { authorization: `Bearer ${credentials.accessToken}` },
    });
    const json = result.json as { id?: string; acct?: string; display_name?: string; username?: string };
    return {
      externalId: json.id ?? "",
      handle: json.acct || json.username || "",
      displayName: json.display_name || json.username || "",
    };
  },
  async findExisting() {
    return null;
  },
  async create(ctx) {
    const base = (ctx.credentials.instanceUrl ?? "").replace(/\/$/, "");
    const mediaIds: string[] = [];
    for (const file of ctx.media) {
      const form = new FormData();
      form.set("file", new Blob([new Uint8Array(file.bytes)], { type: file.mime }), "upload");
      if (file.alt) form.set("description", file.alt);
      let response: Response;
      try {
        response = await safeFetch(
          ctx.fetchImpl,
          `${base}/api/v1/media`,
          {
            method: "POST",
            headers: { authorization: `Bearer ${ctx.credentials.accessToken}` },
            body: form,
            signal: AbortSignal.timeout(25_000),
          },
          "provider",
        );
      } catch (error) {
        if (error instanceof EgressError) {
          throw new ProviderRequestError({
            code: "SSRF",
            reason: "The Mastodon instance address is not public, so nothing was sent.",
            fix: "Use the public https address of the instance.",
            retry: "terminal",
            reachedNetwork: false,
          });
        }
        throw new ProviderRequestError(explainNetworkDown("Mastodon"));
      }
      const text = await response.text();
      const json = text ? (JSON.parse(text) as { id?: string; error?: string }) : {};
      if (!response.ok || !json.id) {
        throw new ProviderRequestError(
          explainHttpFailure({
            providerLabel: "Mastodon",
            status: response.status,
            detail: json.error ?? text.slice(0, 200),
          }),
        );
      }
      mediaIds.push(json.id);
    }
    const result = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Mastodon",
      url: `${base}/api/v1/statuses`,
      method: "POST",
      headers: {
        authorization: `Bearer ${ctx.credentials.accessToken}`,
        "content-type": "application/json",
        "idempotency-key": ctx.idempotencyKey,
      },
      body: JSON.stringify({
        status: ctx.text,
        visibility: "public",
        media_ids: mediaIds,
      }),
    });
    const json = result.json as { id?: string; url?: string };
    return { externalId: json.id ?? "", permalink: json.url };
  },
  async confirmLive(ctx) {
    const base = (ctx.credentials.instanceUrl ?? "").replace(/\/$/, "");
    const result = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Mastodon",
      url: `${base}/api/v1/statuses/${encodeURIComponent(ctx.externalId)}`,
      method: "GET",
      headers: { authorization: `Bearer ${ctx.credentials.accessToken}` },
      tolerate: [404],
    });
    if (result.status === 404) return { externalId: ctx.externalId, permalink: "", live: false };
    const json = result.json as { url?: string };
    if (!json.url) return { externalId: ctx.externalId, permalink: "", live: false };
    return { externalId: ctx.externalId, permalink: json.url, live: true };
  },
};

export const xAdapter: ProviderAdapter = {
  id: "x",
  canLookup: false,
  async verifyCredentials(credentials, fetchImpl) {
    const url = "https://api.x.com/2/users/me";
    const result = await exchange({
      fetchImpl,
      providerLabel: "X",
      url,
      method: "GET",
      headers: {
        authorization: oauth1Header({
          method: "GET",
          url,
          consumerKey: credentials.apiKey ?? "",
          consumerSecret: credentials.apiSecret ?? "",
          token: credentials.accessToken ?? "",
          tokenSecret: credentials.accessSecret ?? "",
        }),
      },
    });
    const data = (result.json as { data?: { id?: string; username?: string; name?: string } }).data;
    return {
      externalId: data?.id ?? "",
      handle: data?.username ?? "",
      displayName: data?.name || data?.username || "",
    };
  },
  async findExisting() {
    return null;
  },
  async create(ctx) {
    if (ctx.media.length) {
      throw new ProviderRequestError({
        code: "MEDIA_STUB",
        reason: "X media upload is not in this version, so the post was not sent.",
        fix: "Publish the text on its own, or attach the image on Bluesky or Mastodon.",
        retry: "terminal",
        reachedNetwork: false,
      });
    }
    const url = "https://api.x.com/2/tweets";
    const result = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "X",
      url,
      method: "POST",
      headers: {
        authorization: oauth1Header({
          method: "POST",
          url,
          consumerKey: ctx.credentials.apiKey ?? "",
          consumerSecret: ctx.credentials.apiSecret ?? "",
          token: ctx.credentials.accessToken ?? "",
          tokenSecret: ctx.credentials.accessSecret ?? "",
        }),
        "content-type": "application/json",
      },
      body: JSON.stringify({ text: ctx.text }),
    });
    const id = (result.json as { data?: { id?: string } }).data?.id ?? "";
    return { externalId: id, permalink: id ? `https://x.com/i/web/status/${id}` : undefined };
  },
  async confirmLive(ctx) {
    if (!ctx.externalId) return { externalId: "", permalink: "", live: false };
    const url = `https://api.x.com/2/tweets/${encodeURIComponent(ctx.externalId)}`;
    const result = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "X",
      url,
      method: "GET",
      headers: {
        authorization: oauth1Header({
          method: "GET",
          url,
          consumerKey: ctx.credentials.apiKey ?? "",
          consumerSecret: ctx.credentials.apiSecret ?? "",
          token: ctx.credentials.accessToken ?? "",
          tokenSecret: ctx.credentials.accessSecret ?? "",
        }),
      },
      tolerate: [404],
    });
    if (result.status === 404) return { externalId: ctx.externalId, permalink: "", live: false };
    return { externalId: ctx.externalId, permalink: `https://x.com/i/web/status/${ctx.externalId}`, live: true };
  },
};

export const linkedinAdapter: ProviderAdapter = {
  id: "linkedin",
  canLookup: false,
  async verifyCredentials(credentials, fetchImpl) {
    const result = await exchange({
      fetchImpl,
      providerLabel: "LinkedIn",
      url: "https://api.linkedin.com/v2/userinfo",
      method: "GET",
      headers: { authorization: `Bearer ${credentials.accessToken}` },
    });
    const json = result.json as { sub?: string; name?: string };
    const author = credentials.authorUrn || (json.sub ? `urn:li:person:${json.sub}` : "");
    return { externalId: author, handle: json.name || author, displayName: json.name || "LinkedIn" };
  },
  async findExisting() {
    return null;
  },
  async create(ctx) {
    if (ctx.media.length) {
      throw new ProviderRequestError({
        code: "MEDIA_STUB",
        reason: "LinkedIn image upload is not in this version, so the post was not sent.",
        fix: "Publish the text, or attach the image on Bluesky or Mastodon.",
        retry: "terminal",
        reachedNetwork: false,
      });
    }
    const author = ctx.credentials.authorUrn || ctx.credentials.externalId;
    const result = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "LinkedIn",
      url: "https://api.linkedin.com/rest/posts",
      method: "POST",
      headers: {
        authorization: `Bearer ${ctx.credentials.accessToken}`,
        "content-type": "application/json",
        "x-restli-protocol-version": "2.0.0",
        "linkedin-version": "202510",
      },
      body: JSON.stringify({
        author,
        commentary: ctx.text,
        visibility: "PUBLIC",
        distribution: {
          feedDistribution: "MAIN_FEED",
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      }),
    });
    const urn = result.headers.get("x-restli-id") ?? "";
    const permalink = urn ? `https://www.linkedin.com/feed/update/${encodeURIComponent(urn)}/` : undefined;
    return { externalId: urn, permalink };
  },
  async confirmLive(ctx) {
    if (!ctx.externalId) return { externalId: "", permalink: "", live: false };
    const url = `https://api.linkedin.com/rest/posts/${encodeURIComponent(ctx.externalId)}`;
    const result = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "LinkedIn",
      url,
      method: "GET",
      headers: {
        authorization: `Bearer ${ctx.credentials.accessToken}`,
        "linkedin-version": "202510",
        "x-restli-protocol-version": "2.0.0",
      },
      tolerate: [404],
    });
    if (result.status === 404) return { externalId: ctx.externalId, permalink: "", live: false };
    return {
      externalId: ctx.externalId,
      permalink: `https://www.linkedin.com/feed/update/${encodeURIComponent(ctx.externalId)}/`,
      live: true,
    };
  },
};

const stubs = Object.fromEntries(
  (["instagram", "facebook", "tiktok", "youtube", "pinterest", "threads", "google_business"] as ProviderId[]).map(
    (provider) => [provider, stubAdapter(provider)],
  ),
) as Record<string, ProviderAdapter>;

const real: Record<string, ProviderAdapter> = {
  bluesky: blueskyAdapter,
  mastodon: mastodonAdapter,
  x: xAdapter,
  linkedin: linkedinAdapter,
  ...stubs,
};

export function adapterFor(provider: string, isDemo: boolean): ProviderAdapter {
  if (isDemo) return demoAdapter;
  return real[provider] ?? stubAdapter(provider as ProviderId);
}

export async function readMediaFiles(
  rows: { path: string; mime: string; alt: string }[],
): Promise<MediaFile[]> {
  const files: MediaFile[] = [];
  for (const row of rows) {
    const bytes = await readFile(assertInsideMediaRoot(row.path));
    files.push({ bytes, mime: row.mime, alt: row.alt });
  }
  return files;
}
