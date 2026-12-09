import type { ProviderAdapter } from "../providers";
import { exchange } from "../exchange";
import { ProviderRequestError } from "../errors";

export const pinterestAdapter: ProviderAdapter = {
  id: "pinterest",
  canLookup: false,
  async verifyCredentials(credentials, fetchImpl) {
    const result = await exchange({
      fetchImpl,
      providerLabel: "Pinterest",
      url: "https://api.pinterest.com/v5/user_account",
      method: "GET",
      headers: { authorization: `Bearer ${credentials.accessToken ?? ""}` },
    });
    const json = result.json as { username?: string; id?: string };
    return { externalId: json.id || json.username || "", handle: json.username || "", displayName: json.username || "Pinterest" };
  },
  async findExisting() {
    return null;
  },
  async create(ctx) {
    const image = ctx.media.find((file) => file.mime.startsWith("image/"));
    if (!image) {
      throw new ProviderRequestError({
        code: "MEDIA",
        reason: "Pinterest needs an image, so nothing was sent.",
        fix: "Attach a JPEG or PNG. Video pins are not in this version.",
        retry: "terminal",
        reachedNetwork: false,
      });
    }
    if (!ctx.credentials.boardId) {
      throw new ProviderRequestError({
        code: "MEDIA",
        reason: "Pinterest needs a board id, so nothing was sent.",
        fix: "Reconnect Pinterest and paste the board id from pinterest.com/board.",
        retry: "terminal",
        reachedNetwork: false,
      });
    }
    const title = (ctx.text.split("\n")[0] || "PostNewsroom").slice(0, 100);
    const created = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Pinterest",
      url: "https://api.pinterest.com/v5/pins",
      method: "POST",
      headers: { authorization: `Bearer ${ctx.credentials.accessToken ?? ""}`, "content-type": "application/json" },
      body: JSON.stringify({
        board_id: ctx.credentials.boardId,
        title,
        description: ctx.text.slice(0, 800),
        media_source: {
          source_type: "image_base64",
          content_type: image.mime,
          data: image.bytes.toString("base64"),
        },
      }),
    });
    const id = (created.json as { id?: string }).id ?? "";
    return { externalId: id, permalink: id ? `https://www.pinterest.com/pin/${id}/` : undefined };
  },
  async confirmLive(ctx) {
    if (!ctx.externalId) return { externalId: "", permalink: "", live: false };
    const result = await exchange({
      fetchImpl: ctx.fetchImpl,
      providerLabel: "Pinterest",
      url: `https://api.pinterest.com/v5/pins/${encodeURIComponent(ctx.externalId)}`,
      method: "GET",
      headers: { authorization: `Bearer ${ctx.credentials.accessToken ?? ""}` },
      tolerate: [404],
    });
    if (result.status === 404) return { externalId: ctx.externalId, permalink: "", live: false };
    const id = (result.json as { id?: string }).id || ctx.externalId;
    return { externalId: id, permalink: `https://www.pinterest.com/pin/${id}/`, live: true };
  },
};
