import { describe, expect, it } from "vitest";
import { decryptString, encryptString } from "./crypto";
import { oauth1Header } from "./oauth1";
import { cronMatches } from "./cron";
import { memoryHit, resetMemoryLimiter } from "./rate-limit";
import { blueskyRkey } from "./ids";
import { simplePdf } from "./pdf";
import { signWebhook } from "./webhooks";

describe("tokens at rest", () => {
  it("round-trips and rejects tampering", () => {
    const key = Buffer.from("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "hex");
    const payload = encryptString(JSON.stringify({ accessToken: "secret-token" }), key);
    expect(payload.startsWith("v1:")).toBe(true);
    expect(decryptString(payload, key)).toContain("secret-token");
    const [version, iv, tag, data] = payload.split(":");
    expect(() => decryptString(`${version}:${iv}:${tag}:${data!.slice(0, -2)}aa`, key)).toThrow();
  });
});

describe("oauth and ids", () => {
  it("signs the same base twice", () => {
    const header = oauth1Header({
      method: "POST",
      url: "https://api.x.com/2/tweets",
      consumerKey: "ck",
      consumerSecret: "cs",
      token: "tk",
      tokenSecret: "ts",
      nonce: "nonce",
      timestamp: "1700000000",
    });
    expect(header).toContain('oauth_signature="');
    expect(header).toBe(
      oauth1Header({
        method: "POST",
        url: "https://api.x.com/2/tweets",
        consumerKey: "ck",
        consumerSecret: "cs",
        token: "tk",
        tokenSecret: "ts",
        nonce: "nonce",
        timestamp: "1700000000",
      }),
    );
  });

  it("builds a bluesky record key without underscores", () => {
    const rkey = blueskyRkey("idem_target");
    expect(rkey).toMatch(/^nr[a-f0-9]{24}$/);
  });
});

describe("cron, limiter, pdf, webhooks", () => {
  it("matches a Monday 14:00 UTC cron", () => {
    const monday = new Date("2026-12-07T14:00:00Z");
    expect(monday.getUTCDay()).toBe(1);
    expect(cronMatches("0 14 * * 1", monday)).toBe(true);
    expect(cronMatches("0 14 * * 1", new Date("2026-12-07T15:00:00Z"))).toBe(false);
  });

  it("blocks the sixth hit in a window", () => {
    resetMemoryLimiter();
    for (let i = 0; i < 5; i += 1) expect(memoryHit("login", 5, 60_000, 1_000).ok).toBe(true);
    expect(memoryHit("login", 5, 60_000, 1_000).ok).toBe(false);
  });

  it("writes a pdf and a signature", () => {
    const pdf = simplePdf(["PostNewsroom report", "Northwind Coffee"]);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(signWebhook("topsecret", "{\"event\":\"post.published\"}")).toMatch(/^sha256=[a-f0-9]{64}$/);
  });
});
