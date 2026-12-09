import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setEgressResolver } from "./egress";
import { facebookAdapter, instagramAdapter, threadsAdapter } from "./networks/meta";
import { googleBusinessAdapter } from "./networks/google-business";
import { pinterestAdapter } from "./networks/pinterest";
import { tiktokAdapter } from "./networks/tiktok";
import { youtubeAdapter } from "./networks/youtube";
import { linkedinAdapter, type MediaFile, type PublishContext } from "./providers";

const image: MediaFile = { bytes: Buffer.from("image-bytes"), mime: "image/jpeg", alt: "Cup", storedPath: "/tmp/postnewsroom-test-data/cup.jpg" };
const video: MediaFile = { bytes: Buffer.from("video-bytes"), mime: "video/mp4", alt: "", storedPath: "/tmp/postnewsroom-test-data/clip.mp4" };

function ctx(partial: Partial<PublishContext> & { fetchImpl: typeof fetch; externalId?: string }): PublishContext & { externalId: string } {
  return {
    text: "The evening edition is one sentence.",
    idempotencyKey: "idem_test",
    credentials: {},
    media: [],
    provider: "threads",
    handle: "northwind",
    externalId: "",
    ...partial,
  };
}

function recorded(handler: (url: string, init: RequestInit) => Response) {
  const calls: { url: string; method: string; body: string }[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    let body = "";
    if (typeof init?.body === "string") body = init.body;
    else if (init?.body instanceof Uint8Array) body = `bytes:${init.body.byteLength}`;
    else if (typeof FormData !== "undefined" && init?.body instanceof FormData) body = "form";
    calls.push({ url, method: init?.method ?? "GET", body });
    return handler(url, init ?? {});
  }) as typeof fetch;
  return { fetchImpl, calls };
}

function json(payload: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json", ...headers } });
}

beforeEach(() => {
  setEgressResolver(async () => [{ address: "8.8.8.8", family: 4 }]);
});

afterEach(() => {
  setEgressResolver(null);
  process.env.APP_URL = "http://localhost:3000";
});

describe("official network adapters", () => {
  it("publishes a Threads text post only when a permalink comes back", async () => {
    const { fetchImpl, calls } = recorded((url) => {
      if (url.includes("/threads_publish")) return json({ id: "media_1" });
      if (url.endsWith("/threads")) return json({ id: "container_1" });
      if (url.includes("fields=id,permalink")) return json({ id: "media_1", permalink: "https://www.threads.net/@northwind/post/media_1" });
      return json({ id: "user_1", username: "northwind" });
    });
    const account = await threadsAdapter.verifyCredentials({ accessToken: "tok" }, fetchImpl);
    expect(account.handle).toBe("northwind");
    const created = await threadsAdapter.create(ctx({ fetchImpl, credentials: { accessToken: "tok", externalId: "user_1" }, provider: "threads" }));
    expect(created.externalId).toBe("media_1");
    expect(calls.filter((call) => call.url.includes("/threads")).length).toBe(2);
    const live = await threadsAdapter.confirmLive(ctx({ fetchImpl, credentials: { accessToken: "tok" }, externalId: "media_1" }));
    expect(live.live).toBe(true);
    expect(live.permalink).toMatch(/^https:\/\/www\.threads\.net\//);
    expect(threadsAdapter.canLookup).toBe(false);
  });

  it("refuses Instagram without a file and without a public desk address", async () => {
    const { fetchImpl, calls } = recorded(() => json({}));
    await expect(instagramAdapter.create(ctx({ fetchImpl, provider: "instagram", credentials: { igUserId: "ig_1", accessToken: "tok" } }))).rejects.toThrow(/image or video/i);
    process.env.APP_URL = "http://localhost:3000";
    await expect(
      instagramAdapter.create(ctx({ fetchImpl, provider: "instagram", credentials: { igUserId: "ig_1", accessToken: "tok" }, media: [image] })),
    ).rejects.toThrow(/public https/i);
    expect(calls).toHaveLength(0);
  });

  it("publishes an Instagram image from a public file link", async () => {
    process.env.APP_URL = "https://desk.example";
    const { fetchImpl, calls } = recorded((url, init) => {
      if (url.endsWith("/media") && init.method === "POST") return json({ id: "container_9" });
      if (url.includes("status_code")) return json({ status_code: "FINISHED" });
      if (url.endsWith("/media_publish")) return json({ id: "ig_media_9" });
      if (url.includes("permalink")) return json({ permalink: "https://www.instagram.com/p/abc/" });
      return json({ id: "ig_1", username: "northwind" });
    });
    const created = await instagramAdapter.create(
      ctx({ fetchImpl, provider: "instagram", credentials: { igUserId: "ig_1", accessToken: "tok" }, media: [image] }),
    );
    expect(created.externalId).toBe("ig_media_9");
    expect(calls[0]?.body).toContain("https://desk.example/backend/v1/public/media/");
    const live = await instagramAdapter.confirmLive(ctx({ fetchImpl, credentials: { accessToken: "tok" }, externalId: "ig_media_9" }));
    expect(live.permalink).toBe("https://www.instagram.com/p/abc/");
  });

  it("uploads a Facebook photo and reads permalink_url", async () => {
    const { fetchImpl, calls } = recorded((url) => {
      if (url.endsWith("/photos")) return json({ id: "photo_1", post_id: "page_1_post_1" });
      if (url.includes("permalink_url")) return json({ permalink_url: "https://www.facebook.com/page/posts/1" });
      return json({ id: "page_1", name: "Northwind" });
    });
    const account = await facebookAdapter.verifyCredentials({ pageAccessToken: "page-tok" }, fetchImpl);
    expect(account.displayName).toBe("Northwind");
    const created = await facebookAdapter.create(
      ctx({ fetchImpl, provider: "facebook", credentials: { pageAccessToken: "page-tok", externalId: "page_1" }, media: [image], text: "Photo caption" }),
    );
    expect(created.externalId).toBe("page_1_post_1");
    expect(calls.some((call) => call.body === "form")).toBe(true);
    const live = await facebookAdapter.confirmLive(ctx({ fetchImpl, credentials: { pageAccessToken: "page-tok" }, externalId: created.externalId }));
    expect(live.live).toBe(true);
  });

  it("attaches a LinkedIn image instead of refusing it", async () => {
    const { fetchImpl, calls } = recorded((url) => {
      if (url.includes("images?action=initializeUpload")) return json({ value: { uploadUrl: "https://www.linkedin.com/dms-uploads/img", image: "urn:li:image:1" } });
      if (url.includes("dms-uploads")) return new Response("", { status: 201 });
      if (url.endsWith("/rest/posts")) return new Response("{}", { status: 201, headers: { "x-restli-id": "urn:li:share:1" } });
      return json({});
    });
    const created = await linkedinAdapter.create(
      ctx({
        fetchImpl,
        provider: "linkedin",
        credentials: { accessToken: "tok", authorUrn: "urn:li:person:1" },
        media: [image],
      }),
    );
    expect(created.permalink).toContain("urn%3Ali%3Ashare%3A1");
    const post = calls.find((call) => call.url.endsWith("/rest/posts"));
    expect(post?.body).toContain("urn:li:image:1");
    expect(linkedinAdapter.canLookup).toBe(false);
  });

  it("uploads a YouTube video and a Short", async () => {
    const { fetchImpl, calls } = recorded((url, init) => {
      if (url.includes("uploadType=resumable")) return new Response("", { status: 200, headers: { location: "https://www.googleapis.com/upload/youtube/v3/session" } });
      if (url.includes("/session")) return json({ id: "vid_1" });
      if (url.includes("youtube/v3/videos?")) return json({ items: [{ status: { privacyStatus: "public", uploadStatus: "processed" } }] });
      if (url.includes("channels")) return json({ items: [{ id: "ch_1", snippet: { title: "Northwind" } }] });
      return json({}, init.method === "PUT" ? 200 : 500);
    });
    const account = await youtubeAdapter.verifyCredentials({ accessToken: "tok" }, fetchImpl);
    expect(account.externalId).toBe("ch_1");
    const created = await youtubeAdapter.create(
      ctx({ fetchImpl, provider: "youtube", credentials: { accessToken: "tok", format: "shorts" }, media: [video], text: "A short clip" }),
    );
    expect(created.permalink).toBe("https://www.youtube.com/shorts/vid_1");
    expect(calls.some((call) => call.method === "PUT" && call.body.startsWith("bytes:"))).toBe(true);
    const live = await youtubeAdapter.confirmLive(ctx({ fetchImpl, credentials: { accessToken: "tok", format: "shorts" }, externalId: "vid_1", text: "A short clip" }));
    expect(live.live).toBe(true);
    await expect(youtubeAdapter.create(ctx({ fetchImpl, provider: "youtube", credentials: { accessToken: "tok" } }))).rejects.toThrow(/needs a video/i);
  });

  it("uploads a TikTok video and waits for the public id", async () => {
    const { fetchImpl } = recorded((url) => {
      if (url.includes("/video/init/")) return json({ data: { publish_id: "pub_1", upload_url: "https://upload.tiktokapis.com/video" } });
      if (url.includes("upload.tiktokapis.com")) return new Response("", { status: 201 });
      if (url.includes("status/fetch")) return json({ data: { status: "PUBLISH_COMPLETE", publicaly_available_post_id: ["777"] } });
      return json({ data: { user: { open_id: "open_1", username: "northwind", display_name: "Northwind" } } });
    });
    const account = await tiktokAdapter.verifyCredentials({ accessToken: "tok" }, fetchImpl);
    expect(account.handle).toBe("northwind");
    const created = await tiktokAdapter.create(ctx({ fetchImpl, provider: "tiktok", credentials: { accessToken: "tok", privacyLevel: "SELF_ONLY" }, media: [video], handle: "northwind" }));
    expect(created.externalId).toBe("pub_1");
    expect(created.permalink).toBeUndefined();
    const live = await tiktokAdapter.confirmLive(ctx({ fetchImpl, credentials: { accessToken: "tok" }, externalId: "pub_1", handle: "northwind" }));
    expect(live.permalink).toBe("https://www.tiktok.com/@northwind/video/777");
    expect(tiktokAdapter.canLookup).toBe(false);
  });

  it("creates a Pinterest pin from the image bytes", async () => {
    const { fetchImpl, calls } = recorded((url) => {
      if (url.endsWith("/pins") && !url.includes("/pins/")) return json({ id: "pin_1" });
      if (url.includes("/pins/pin_1")) return json({ id: "pin_1" });
      return json({ username: "northwind", id: "user_1" });
    });
    await pinterestAdapter.verifyCredentials({ accessToken: "tok" }, fetchImpl);
    const created = await pinterestAdapter.create(
      ctx({ fetchImpl, provider: "pinterest", credentials: { accessToken: "tok", boardId: "board_1" }, media: [image] }),
    );
    expect(created.permalink).toBe("https://www.pinterest.com/pin/pin_1/");
    expect(calls.find((call) => call.url.endsWith("/v5/pins"))?.body).toContain("image_base64");
    const live = await pinterestAdapter.confirmLive(ctx({ fetchImpl, credentials: { accessToken: "tok" }, externalId: "pin_1" }));
    expect(live.live).toBe(true);
    await expect(pinterestAdapter.create(ctx({ fetchImpl, credentials: { accessToken: "tok", boardId: "board_1" } }))).rejects.toThrow(/needs an image/i);
  });

  it("publishes a Google Business local post when searchUrl is present", async () => {
    const { fetchImpl } = recorded((url, init) => {
      if (url.includes("localPosts")) return json({ name: "accounts/1/locations/2/localPosts/3", searchUrl: "https://local.google.com/place?post=3" });
      if (init.method === "GET" && url.includes("localPosts")) return json({ searchUrl: "https://local.google.com/place?post=3" });
      return json({ name: "locations/2", title: "Northwind Coffee" });
    });
    const account = await googleBusinessAdapter.verifyCredentials({ accessToken: "tok", location: "accounts/1/locations/2" }, fetchImpl);
    expect(account.displayName).toBe("Northwind Coffee");
    const created = await googleBusinessAdapter.create(
      ctx({ fetchImpl, provider: "google_business", credentials: { accessToken: "tok", location: "accounts/1/locations/2" }, text: "Open late tonight." }),
    );
    expect(created.permalink).toMatch(/^https:\/\/local\.google\.com\//);
    const live = await googleBusinessAdapter.confirmLive(ctx({ fetchImpl, credentials: { accessToken: "tok" }, externalId: created.externalId }));
    expect(live.live).toBe(true);
    expect(googleBusinessAdapter.canLookup).toBe(false);
  });
});
