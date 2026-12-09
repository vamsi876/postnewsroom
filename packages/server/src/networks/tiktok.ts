import type { ProviderAdapter } from "../providers";
import { exchange } from "../exchange";
import { ProviderRequestError } from "../errors";
import { issuePublicMediaUrl } from "../media-grant";

const api = "https://open.tiktokapis.com";

export const tiktokAdapter: ProviderAdapter = {
  id: "tiktok",
  canLookup: false,
  async verifyCredentials(credentials, fetchImpl) {
    const result = await exchange({
      fetchImpl,
      providerLabel: "TikTok",
      url: `${api}/v2/user/info/?fields=open_id,display_name,username`,
      method: "GET",
      headers: { authorization: `Bearer ${credentials.accessToken ?? ""}` },
    });
    const user = (result.json as { data?: { user?: { open_id?: string; display_name?: string; username?: string } } }).data?.user;
    return {
      externalId: user?.open_id ?? "",
      handle: user?.username || user?.open_id || "",
      displayName: user?.display_name || user?.username || "TikTok",
    };
  },
  async findExisting() {
    return null;
  },
  async create(ctx) {
    const video = ctx.media.find((file) => file.mime.startsWith("video/"));
    const photo = ctx.media.find((file) => file.mime.startsWith("image/"));
    if (video) return uploadVideo(ctx, video.bytes, video.mime);
    if (photo) return uploadPhoto(ctx, photo);
    throw new ProviderRequestError({
      code: "MEDIA",
      reason: "TikTok needs a video or a photo, so nothing was sent.",
      fix: "Attach an MP4 or a JPEG, then submit the draft again.",
      retry: "terminal",
      reachedNetwork: false,
    });
  },
  async confirmLive(ctx) {
    if (!ctx.externalId) return { externalId: "", permalink: "", live: false };
    if (ctx.externalId.startsWith("video:")) {
      const id = ctx.externalId.slice("video:".length);
      const permalink = `https://www.tiktok.com/@${ctx.handle || "share"}/video/${id}`;
      return { externalId: ctx.externalId, permalink, live: true };
    }
    const result = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "TikTok",
      url: `${api}/v2/post/publish/status/fetch/`,
      method: "POST",
      headers: { authorization: `Bearer ${ctx.credentials.accessToken ?? ""}`, "content-type": "application/json" },
      body: JSON.stringify({ publish_id: ctx.externalId }),
      tolerate: [404],
    });
    const data = (result.json as { data?: { status?: string; publicaly_available_post_id?: string[] } }).data;
    const postId = data?.publicaly_available_post_id?.[0];
    if (data?.status === "PUBLISH_COMPLETE" && postId) {
      return {
        externalId: `video:${postId}`,
        permalink: `https://www.tiktok.com/@${ctx.handle || "share"}/video/${postId}`,
        live: true,
      };
    }
    return { externalId: ctx.externalId, permalink: "", live: false };
  },
};

async function uploadVideo(
  ctx: Parameters<ProviderAdapter["create"]>[0],
  bytes: Buffer,
  mime: string,
): Promise<{ externalId: string; permalink?: string }> {
  const privacy = ctx.credentials.privacyLevel || "PUBLIC_TO_EVERYONE";
  const init = await exchange({
    fetchImpl: ctx.fetchImpl,
    providerLabel: "TikTok",
    url: `${api}/v2/post/publish/video/init/`,
    method: "POST",
    headers: { authorization: `Bearer ${ctx.credentials.accessToken ?? ""}`, "content-type": "application/json" },
    body: JSON.stringify({
      post_info: {
        title: ctx.text.slice(0, 2200),
        privacy_level: privacy,
        disable_duet: false,
        disable_stitch: false,
        disable_comment: false,
      },
      source_info: {
        source: "FILE_UPLOAD",
        video_size: bytes.length,
        chunk_size: bytes.length,
        total_chunk_count: 1,
      },
    }),
  });
  const data = (init.json as { data?: { publish_id?: string; upload_url?: string } }).data;
  if (!data?.publish_id || !data.upload_url) {
    throw new ProviderRequestError({
      code: "MEDIA",
      reason: "TikTok did not return an upload address. Nothing was published.",
      fix: "Check video.publish on your TikTok app. An unaudited app can only post as a private draft. Set the privacy to SELF_ONLY if TikTok asks for that.",
      retry: "terminal",
      reachedNetwork: true,
    });
  }
  await exchange({
    fetchImpl: ctx.fetchImpl,
    providerLabel: "TikTok",
    url: data.upload_url,
    method: "PUT",
    headers: {
      "content-type": mime,
      "content-length": String(bytes.length),
      "content-range": `bytes 0-${bytes.length - 1}/${bytes.length}`,
    },
    body: bytes,
  });
  return { externalId: data.publish_id };
}

async function uploadPhoto(
  ctx: Parameters<ProviderAdapter["create"]>[0],
  photo: { bytes: Buffer; mime: string; storedPath?: string },
): Promise<{ externalId: string }> {
  if (!photo.storedPath) {
    throw new ProviderRequestError({
      code: "MEDIA_URL",
      reason: "TikTok photos are pulled from a public address, and this file has no saved path. Nothing was sent.",
      fix: "Attach the photo again.",
      retry: "terminal",
      reachedNetwork: false,
    });
  }
  const url = await issuePublicMediaUrl(photo.storedPath, photo.mime);
  const init = await exchange({
    fetchImpl: ctx.fetchImpl,
    providerLabel: "TikTok",
    url: `${api}/v2/post/publish/content/init/`,
    method: "POST",
    headers: { authorization: `Bearer ${ctx.credentials.accessToken ?? ""}`, "content-type": "application/json" },
    body: JSON.stringify({
      post_info: {
        title: ctx.text.slice(0, 2200),
        description: ctx.text.slice(0, 4000),
        privacy_level: ctx.credentials.privacyLevel || "PUBLIC_TO_EVERYONE",
      },
      source_info: { source: "PULL_FROM_URL", photo_images: [url], photo_cover_index: 0 },
      post_mode: "DIRECT_POST",
      media_type: "PHOTO",
    }),
  });
  const publishId = (init.json as { data?: { publish_id?: string } }).data?.publish_id ?? "";
  if (!publishId) {
    throw new ProviderRequestError({
      code: "MEDIA",
      reason: "TikTok did not accept the photo. Nothing was published.",
      fix: "Confirm the app can publish photos, and that APP_URL is a public https address TikTok can download.",
      retry: "terminal",
      reachedNetwork: true,
    });
  }
  return { externalId: publishId };
}
