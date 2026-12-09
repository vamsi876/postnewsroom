import type { LivePost, ProviderAdapter, PublishContext, VerifiedAccount } from "../providers";
import { exchange } from "../exchange";
import { ProviderRequestError } from "../errors";
import { issuePublicMediaUrl } from "../media-grant";

const graph = "https://graph.facebook.com/v22.0";
const threads = "https://graph.threads.net/v1.0";

function auth(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

function missing(provider: string, what: string, fix: string): never {
  throw new ProviderRequestError({
    code: "MEDIA",
    reason: `${provider} needs ${what}, so nothing was sent.`,
    fix,
    retry: "terminal",
    reachedNetwork: false,
  });
}

async function publicFile(file: { bytes: Buffer; mime: string; alt: string }, storedPath: string | undefined): Promise<string> {
  if (!storedPath) {
    throw new ProviderRequestError({
      code: "MEDIA_URL",
      reason: "The file is not on disk, so the network cannot download it. Nothing was sent.",
      fix: "Attach the image again, then submit the draft for approval.",
      retry: "terminal",
      reachedNetwork: false,
    });
  }
  return issuePublicMediaUrl(storedPath, file.mime);
}

export const threadsAdapter: ProviderAdapter = {
  id: "threads",
  canLookup: false,
  async verifyCredentials(credentials, fetchImpl): Promise<VerifiedAccount> {
    const result = await exchange({
      fetchImpl,
      providerLabel: "Threads",
      url: `${threads}/me?fields=id,username,name`,
      method: "GET",
      headers: auth(credentials.accessToken ?? ""),
    });
    const json = result.json as { id?: string; username?: string; name?: string };
    return { externalId: json.id ?? "", handle: json.username || json.id || "", displayName: json.name || json.username || "Threads" };
  },
  async findExisting() {
    return null;
  },
  async create(ctx) {
    const userId = ctx.credentials.userId || ctx.credentials.externalId;
    if (!userId) missing("Threads", "a user id", "Reconnect Threads. The check should save the user id.");
    const image = ctx.media.find((file) => file.mime.startsWith("image/"));
    const body: Record<string, string> = image
      ? { media_type: "IMAGE", image_url: await publicFile(image, image.storedPath), text: ctx.text }
      : { media_type: "TEXT", text: ctx.text };
    if (!image && ctx.media.length) missing("Threads", "an image or text", "Threads video is not in this version. Remove the video or publish the text.");
    const container = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Threads",
      url: `${threads}/${encodeURIComponent(userId)}/threads`,
      method: "POST",
      headers: { ...auth(ctx.credentials.accessToken ?? ""), "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const creationId = (container.json as { id?: string }).id ?? "";
    if (!creationId) missing("Threads", "a container id", "Threads did not accept the draft. Read the error and try a shorter post.");
    const published = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Threads",
      url: `${threads}/${encodeURIComponent(userId)}/threads_publish`,
      method: "POST",
      headers: { ...auth(ctx.credentials.accessToken ?? ""), "content-type": "application/json" },
      body: JSON.stringify({ creation_id: creationId }),
    });
    const mediaId = (published.json as { id?: string }).id ?? "";
    return { externalId: mediaId };
  },
  async confirmLive(ctx) {
    if (!ctx.externalId) return { externalId: "", permalink: "", live: false };
    const result = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Threads",
      url: `${threads}/${encodeURIComponent(ctx.externalId)}?fields=id,permalink`,
      method: "GET",
      headers: auth(ctx.credentials.accessToken ?? ""),
      tolerate: [404],
    });
    if (result.status === 404) return { externalId: ctx.externalId, permalink: "", live: false };
    const permalink = (result.json as { permalink?: string }).permalink ?? "";
    return { externalId: ctx.externalId, permalink, live: permalink.startsWith("https://") };
  },
};

export const instagramAdapter: ProviderAdapter = {
  id: "instagram",
  canLookup: false,
  async verifyCredentials(credentials, fetchImpl) {
    const userId = credentials.igUserId || credentials.externalId;
    if (!userId) missing("Instagram", "the business account id", "Paste the Instagram business account id from your Meta app.");
    const result = await exchange({
      fetchImpl,
      providerLabel: "Instagram",
      url: `${graph}/${encodeURIComponent(userId)}?fields=id,username,name`,
      method: "GET",
      headers: auth(credentials.accessToken ?? ""),
    });
    const json = result.json as { id?: string; username?: string; name?: string };
    return { externalId: json.id || userId, handle: json.username || userId, displayName: json.name || json.username || "Instagram" };
  },
  async findExisting() {
    return null;
  },
  async create(ctx) {
    const userId = ctx.credentials.igUserId || ctx.credentials.externalId;
    if (!userId) missing("Instagram", "the business account id", "Reconnect Instagram and paste the business account id.");
    const file = ctx.media[0];
    if (!file) missing("Instagram", "an image or video", "Attach one image or video. Instagram does not publish text on its own.");
    const url = await publicFile(file, file.storedPath);
    const isVideo = file.mime.startsWith("video/");
    const container = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Instagram",
      url: `${graph}/${encodeURIComponent(userId)}/media`,
      method: "POST",
      headers: { ...auth(ctx.credentials.accessToken ?? ""), "content-type": "application/json" },
      body: JSON.stringify(
        isVideo
          ? { media_type: "REELS", video_url: url, caption: ctx.text }
          : { image_url: url, caption: ctx.text },
      ),
    });
    const creationId = (container.json as { id?: string }).id ?? "";
    if (!creationId) missing("Instagram", "a media container", "Instagram did not accept the file. Use a JPEG, PNG, or MP4 that the public address can serve.");
    const status = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Instagram",
      url: `${graph}/${encodeURIComponent(creationId)}?fields=status_code`,
      method: "GET",
      headers: auth(ctx.credentials.accessToken ?? ""),
    });
    const code = (status.json as { status_code?: string }).status_code;
    if (code && code !== "FINISHED" && code !== "PUBLISHED") {
      throw new ProviderRequestError({
        code: "PROCESSING",
        reason: "Instagram is still processing the file. This attempt stopped before publish, so it is not marked live.",
        fix: "Check the Instagram account. If the post is missing, duplicate the draft and submit it again. This network cannot be searched, so Retry will not upload a second copy.",
        retry: "ambiguous",
        reachedNetwork: true,
      });
    }
    const published = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Instagram",
      url: `${graph}/${encodeURIComponent(userId)}/media_publish`,
      method: "POST",
      headers: { ...auth(ctx.credentials.accessToken ?? ""), "content-type": "application/json" },
      body: JSON.stringify({ creation_id: creationId }),
    });
    return { externalId: (published.json as { id?: string }).id ?? "" };
  },
  async confirmLive(ctx) {
    return confirmGraphPermalink(ctx, "Instagram");
  },
};

export const facebookAdapter: ProviderAdapter = {
  id: "facebook",
  canLookup: false,
  async verifyCredentials(credentials, fetchImpl) {
    const result = await exchange({
      fetchImpl,
      providerLabel: "Facebook",
      url: `${graph}/me?fields=id,name`,
      method: "GET",
      headers: auth(credentials.pageAccessToken || credentials.accessToken || ""),
    });
    const json = result.json as { id?: string; name?: string };
    return { externalId: json.id ?? "", handle: json.name || json.id || "", displayName: json.name || "Facebook Page" };
  },
  async findExisting() {
    return null;
  },
  async create(ctx) {
    const pageId = ctx.credentials.pageId || ctx.credentials.externalId;
    const token = ctx.credentials.pageAccessToken || ctx.credentials.accessToken || "";
    if (!pageId) missing("Facebook", "a Page id", "Reconnect the Page. The check should save the Page id.");
    const file = ctx.media[0];
    if (file) {
      const form = new FormData();
      form.set("source", new Blob([new Uint8Array(file.bytes)], { type: file.mime }), "upload");
      form.set("caption", ctx.text);
      form.set("published", "true");
      const kind = file.mime.startsWith("video/") ? "videos" : "photos";
      const created = await exchange({
        fetchImpl: ctx.fetchImpl,
        providerLabel: "Facebook",
        url: `${graph}/${encodeURIComponent(pageId)}/${kind}`,
        method: "POST",
        headers: auth(token),
        body: form,
      });
      const json = created.json as { id?: string; post_id?: string };
      return { externalId: json.post_id || json.id || "" };
    }
    const created = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Facebook",
      url: `${graph}/${encodeURIComponent(pageId)}/feed`,
      method: "POST",
      headers: { ...auth(token), "content-type": "application/json" },
      body: JSON.stringify({ message: ctx.text, published: true }),
    });
    return { externalId: (created.json as { id?: string }).id ?? "" };
  },
  async confirmLive(ctx) {
    return confirmGraphPermalink(ctx, "Facebook");
  },
};

async function confirmGraphPermalink(ctx: PublishContext & { externalId: string }, providerLabel: string): Promise<LivePost> {
  if (!ctx.externalId) return { externalId: "", permalink: "", live: false };
  const token = ctx.credentials.pageAccessToken || ctx.credentials.accessToken || "";
  const result = await exchange({
    fetchImpl: ctx.fetchImpl,
    providerLabel,
    url: `${graph}/${encodeURIComponent(ctx.externalId)}?fields=permalink_url,permalink`,
    method: "GET",
    headers: auth(token),
    tolerate: [404],
  });
  if (result.status === 404) return { externalId: ctx.externalId, permalink: "", live: false };
  const json = result.json as { permalink_url?: string; permalink?: string };
  const permalink = json.permalink_url || json.permalink || "";
  return { externalId: ctx.externalId, permalink, live: permalink.startsWith("https://") };
}
