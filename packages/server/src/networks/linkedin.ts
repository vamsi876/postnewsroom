import type { MediaFile, PublishContext } from "../providers";
import { exchange } from "../exchange";
import { ProviderRequestError } from "../errors";

const rest = {
  authorization: "",
  "content-type": "application/json",
  "x-restli-protocol-version": "2.0.0",
  "linkedin-version": "202510",
};

function headers(token: string): Record<string, string> {
  return { ...rest, authorization: `Bearer ${token}` };
}

export async function linkedInMedia(ctx: PublishContext, author: string): Promise<{ id: string; altText?: string } | undefined> {
  if (!ctx.media.length) return undefined;
  const video = ctx.media.find((file) => file.mime.startsWith("video/"));
  const images = ctx.media.filter((file) => file.mime.startsWith("image/"));
  if (video && images.length) {
    throw new ProviderRequestError({
      code: "MEDIA",
      reason: "LinkedIn takes one video or images, not both. Nothing was sent.",
      fix: "Remove either the video or the images, then submit the draft again.",
      retry: "terminal",
      reachedNetwork: false,
    });
  }
  if (video) return { id: await uploadVideo(ctx, author, video) };
  if (images.length === 1) return { id: await uploadImage(ctx, author, images[0]!), altText: images[0]!.alt || undefined };
  const ids = [];
  for (const image of images.slice(0, 9)) ids.push(await uploadImage(ctx, author, image));
  return { id: ids[0] ?? "" };
}

export async function linkedInContent(ctx: PublishContext, author: string): Promise<Record<string, unknown> | undefined> {
  if (!ctx.media.length) return undefined;
  const images = ctx.media.filter((file) => file.mime.startsWith("image/"));
  if (images.length > 1 && !ctx.media.some((file) => file.mime.startsWith("video/"))) {
    const media = [];
    for (const image of images.slice(0, 9)) {
      media.push({ id: await uploadImage(ctx, author, image), altText: image.alt || undefined });
    }
    return { multiImage: { images: media } };
  }
  const single = await linkedInMedia(ctx, author);
  if (!single) return undefined;
  return { media: { id: single.id, altText: single.altText } };
}

async function uploadImage(ctx: PublishContext, author: string, file: MediaFile): Promise<string> {
  const init = await exchange({
    fetchImpl: ctx.fetchImpl,
    providerLabel: "LinkedIn",
    url: "https://api.linkedin.com/rest/images?action=initializeUpload",
    method: "POST",
    headers: headers(ctx.credentials.accessToken ?? ""),
    body: JSON.stringify({ initializeUploadRequest: { owner: author } }),
  });
  const value = (init.json as { value?: { uploadUrl?: string; image?: string } }).value;
  if (!value?.uploadUrl || !value.image) {
    throw new ProviderRequestError({
      code: "MEDIA",
      reason: "LinkedIn did not return an image upload address. Nothing was published.",
      fix: "Reconnect LinkedIn with w_member_social, then submit the draft again.",
      retry: "terminal",
      reachedNetwork: true,
    });
  }
  await exchange({
    fetchImpl: ctx.fetchImpl,
    providerLabel: "LinkedIn",
    url: value.uploadUrl,
    method: "PUT",
    headers: { authorization: `Bearer ${ctx.credentials.accessToken ?? ""}`, "content-type": file.mime },
    body: file.bytes,
  });
  return value.image;
}

async function uploadVideo(ctx: PublishContext, author: string, file: MediaFile): Promise<string> {
  const init = await exchange({
    fetchImpl: ctx.fetchImpl,
    providerLabel: "LinkedIn",
    url: "https://api.linkedin.com/rest/videos?action=initializeUpload",
    method: "POST",
    headers: headers(ctx.credentials.accessToken ?? ""),
    body: JSON.stringify({
      initializeUploadRequest: {
        owner: author,
        fileSizeBytes: file.bytes.length,
        uploadCaptions: false,
        uploadThumbnail: false,
      },
    }),
  });
  const value = (init.json as {
    value?: { uploadInstructions?: { uploadUrl: string }[]; video?: string; uploadToken?: string };
  }).value;
  const parts = value?.uploadInstructions ?? [];
  if (!value?.video || !parts.length) {
    throw new ProviderRequestError({
      code: "MEDIA",
      reason: "LinkedIn did not return a video upload address. Nothing was published.",
      fix: "Reconnect LinkedIn with w_member_social, then submit the draft again.",
      retry: "terminal",
      reachedNetwork: true,
    });
  }
  const uploadedPartIds: string[] = [];
  for (const part of parts) {
    const put = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "LinkedIn",
      url: part.uploadUrl,
      method: "PUT",
      headers: { "content-type": "application/octet-stream" },
      body: file.bytes,
    });
    const etag = put.headers.get("etag");
    if (etag) uploadedPartIds.push(etag);
  }
  await exchange({
    fetchImpl: ctx.fetchImpl,
    providerLabel: "LinkedIn",
    url: "https://api.linkedin.com/rest/videos?action=finalizeUpload",
    method: "POST",
    headers: headers(ctx.credentials.accessToken ?? ""),
    body: JSON.stringify({
      finalizeUploadRequest: { video: value.video, uploadToken: value.uploadToken ?? "", uploadedPartIds },
    }),
  });
  return value.video;
}
