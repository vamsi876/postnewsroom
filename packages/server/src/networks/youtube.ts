import type { ProviderAdapter } from "../providers";
import { exchange } from "../exchange";
import { ProviderRequestError } from "../errors";

export const youtubeAdapter: ProviderAdapter = {
  id: "youtube",
  canLookup: false,
  async verifyCredentials(credentials, fetchImpl) {
    const result = await exchange({
      fetchImpl,
      providerLabel: "YouTube",
      url: "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
      method: "GET",
      headers: { authorization: `Bearer ${credentials.accessToken ?? ""}` },
    });
    const channel = (result.json as { items?: { id?: string; snippet?: { title?: string } }[] }).items?.[0];
    return {
      externalId: channel?.id ?? "",
      handle: channel?.snippet?.title || channel?.id || "",
      displayName: channel?.snippet?.title || "YouTube",
    };
  },
  async findExisting() {
    return null;
  },
  async create(ctx) {
    const video = ctx.media.find((file) => file.mime.startsWith("video/"));
    if (!video) {
      throw new ProviderRequestError({
        code: "MEDIA",
        reason: "YouTube needs a video, so nothing was sent.",
        fix: "Attach an MP4. A Short is the same upload with #Shorts in the description.",
        retry: "terminal",
        reachedNetwork: false,
      });
    }
    const shorts = ctx.text.includes("#Shorts") || ctx.credentials.format === "shorts";
    const description = shorts && !ctx.text.includes("#Shorts") ? `${ctx.text}\n#Shorts` : ctx.text;
    const title = (ctx.text.split("\n")[0] || "PostNewsroom").replace("#Shorts", "").trim().slice(0, 100) || "PostNewsroom";
    const start = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "YouTube",
      url: "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
      method: "POST",
      headers: {
        authorization: `Bearer ${ctx.credentials.accessToken ?? ""}`,
        "content-type": "application/json; charset=UTF-8",
        "x-upload-content-type": video.mime,
        "x-upload-content-length": String(video.bytes.length),
      },
      body: JSON.stringify({
        snippet: { title, description, categoryId: "22" },
        status: { privacyStatus: "public", selfDeclaredMadeForKids: false },
      }),
    });
    const location = start.headers.get("location");
    if (!location) {
      throw new ProviderRequestError({
        code: "MEDIA",
        reason: "YouTube did not return an upload address. Nothing was published.",
        fix: "Reconnect YouTube with the youtube.upload scope, then submit the draft again.",
        retry: "terminal",
        reachedNetwork: true,
      });
    }
    const uploaded = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "YouTube",
      url: location,
      method: "PUT",
      headers: {
        authorization: `Bearer ${ctx.credentials.accessToken ?? ""}`,
        "content-type": video.mime,
        "content-length": String(video.bytes.length),
      },
      body: video.bytes,
    });
    const id = (uploaded.json as { id?: string }).id ?? "";
    const permalink = id ? (shorts ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`) : undefined;
    return { externalId: id, permalink };
  },
  async confirmLive(ctx) {
    if (!ctx.externalId) return { externalId: "", permalink: "", live: false };
    const result = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "YouTube",
      url: `https://www.googleapis.com/youtube/v3/videos?part=status,snippet&id=${encodeURIComponent(ctx.externalId)}`,
      method: "GET",
      headers: { authorization: `Bearer ${ctx.credentials.accessToken ?? ""}` },
      tolerate: [404],
    });
    const item = (result.json as { items?: { status?: { privacyStatus?: string; uploadStatus?: string } }[] }).items?.[0];
    if (!item) return { externalId: ctx.externalId, permalink: "", live: false };
    const shorts = ctx.text.includes("#Shorts") || ctx.credentials.format === "shorts";
    const permalink = shorts ? `https://www.youtube.com/shorts/${ctx.externalId}` : `https://www.youtube.com/watch?v=${ctx.externalId}`;
    const live = item.status?.privacyStatus === "public" && item.status.uploadStatus !== "failed" && item.status.uploadStatus !== "rejected";
    return { externalId: ctx.externalId, permalink: live ? permalink : "", live };
  },
};
