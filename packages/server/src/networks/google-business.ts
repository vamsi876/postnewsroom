import type { ProviderAdapter } from "../providers";
import { exchange } from "../exchange";
import { ProviderRequestError } from "../errors";
import { issuePublicMediaUrl } from "../media-grant";

export const googleBusinessAdapter: ProviderAdapter = {
  id: "google_business",
  canLookup: false,
  async verifyCredentials(credentials, fetchImpl) {
    const location = credentials.location || credentials.externalId;
    if (!location) {
      throw new ProviderRequestError({
        code: "AUTH",
        reason: "Google Business needs the location path, so the account was not connected.",
        fix: "Paste a path like accounts/123/locations/456 from your Google Cloud project.",
        retry: "terminal",
        reachedNetwork: false,
      });
    }
    const locationId = location.match(/locations\/[^/]+/)?.[0] ?? location.replace(/^\//, "");
    const result = await exchange({
      fetchImpl,
      providerLabel: "Google Business",
      url: `https://mybusinessbusinessinformation.googleapis.com/v1/${locationId}?readMask=name,title`,
      method: "GET",
      headers: { authorization: `Bearer ${credentials.accessToken ?? ""}` },
    });
    const json = result.json as { name?: string; title?: string };
    return { externalId: json.name || location, handle: json.title || location, displayName: json.title || "Google Business" };
  },
  async findExisting() {
    return null;
  },
  async create(ctx) {
    const parent = (ctx.credentials.location || ctx.credentials.externalId || "").replace(/^\//, "");
    if (!parent.includes("/locations/")) {
      throw new ProviderRequestError({
        code: "MEDIA",
        reason: "Google Business needs a location path, so nothing was sent.",
        fix: "Reconnect the account and paste accounts/123/locations/456.",
        retry: "terminal",
        reachedNetwork: false,
      });
    }
    const summary = ctx.text.slice(0, 1500);
    const media = [];
    for (const file of ctx.media.slice(0, 1)) {
      if (!file.storedPath) continue;
      const sourceUrl = await issuePublicMediaUrl(file.storedPath, file.mime);
      media.push({ mediaFormat: file.mime.startsWith("video/") ? "VIDEO" : "PHOTO", sourceUrl });
    }
    const created = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Google Business",
      url: `https://mybusiness.googleapis.com/v4/${parent}/localPosts`,
      method: "POST",
      headers: { authorization: `Bearer ${ctx.credentials.accessToken ?? ""}`, "content-type": "application/json" },
      body: JSON.stringify({
        languageCode: "en",
        summary,
        topicType: "STANDARD",
        ...(media.length ? { media } : {}),
      }),
    });
    const json = created.json as { name?: string; searchUrl?: string };
    return { externalId: json.name ?? "", permalink: json.searchUrl };
  },
  async confirmLive(ctx) {
    if (!ctx.externalId) return { externalId: "", permalink: "", live: false };
    const result = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Google Business",
      url: `https://mybusiness.googleapis.com/v4/${ctx.externalId.replace(/^\//, "")}`,
      method: "GET",
      headers: { authorization: `Bearer ${ctx.credentials.accessToken ?? ""}` },
      tolerate: [404],
    });
    if (result.status === 404) return { externalId: ctx.externalId, permalink: "", live: false };
    const searchUrl = (result.json as { searchUrl?: string }).searchUrl ?? "";
    return { externalId: ctx.externalId, permalink: searchUrl, live: searchUrl.startsWith("https://") };
  },
};
