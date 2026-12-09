import { describe, expect, it } from "vitest";
import { contentHash } from "./hash";
import { decidePublishStep, explainHttpFailure, explainUnverified, retryDisposition } from "./publish-decision";
import { nextBestSlot } from "./slot";
import { scoreVoice } from "./voice";
import { isQuietHour, shiftOutOfQuietHours } from "./quiet";
import { effectFor, capAutonomy } from "./access";
import { blueskyLinkFacets, fitToLimit, textLength } from "./text";
import { product } from "./product";

describe("product", () => {
  it("is PostNewsroom in one place", () => {
    expect(product.name).toBe("PostNewsroom");
    expect(product.slug).toBe("postnewsroom");
    expect(product.tagline).toMatch(/alternative to Metricool/i);
    expect(product.repository).toBe("https://github.com/vamsi876/postnewsroom");
  });
});

describe("content hash", () => {
  it("changes when the body changes and ignores schedule", () => {
    const base = { body: "Stone fruit.", variants: [], mediaIds: [], accountIds: ["a"] };
    const again = contentHash(base);
    expect(contentHash(base)).toBe(again);
    expect(contentHash({ ...base, body: "Cocoa." })).not.toBe(again);
    expect(contentHash({ ...base, mediaIds: ["m2", "m1"] })).toBe(contentHash({ ...base, mediaIds: ["m1", "m2"] }));
  });
});

describe("publish decisions", () => {
  it("never creates twice when the last attempt may have landed", () => {
    expect(decidePublishStep({ externalId: "at://x", foundExisting: false, createStartedAt: null, canLookup: false })).toBe("confirm");
    expect(decidePublishStep({ externalId: "", foundExisting: true, createStartedAt: new Date(), canLookup: false })).toBe("confirm");
    expect(decidePublishStep({ externalId: "", foundExisting: false, createStartedAt: new Date(), canLookup: false })).toBe("stop_ambiguous");
    expect(decidePublishStep({ externalId: "", foundExisting: false, createStartedAt: new Date(), canLookup: true })).toBe("create");
    expect(decidePublishStep({ externalId: "", foundExisting: false, createStartedAt: null, canLookup: false })).toBe("create");
  });

  it("does not retry a create the network cannot look up", () => {
    expect(retryDisposition({ retry: "safe", reachedNetwork: false, canLookup: false })).toBe("requeue");
    expect(retryDisposition({ retry: "safe", reachedNetwork: true, canLookup: true })).toBe("requeue");
    expect(retryDisposition({ retry: "safe", reachedNetwork: true, canLookup: false })).toBe("stop");
    expect(retryDisposition({ retry: "ambiguous", reachedNetwork: true, canLookup: true })).toBe("stop");
  });

  it("picks the next best hour in the brand timezone", () => {
    const slot = nextBestSlot([9, 15], "UTC", new Date("2026-12-09T08:00:00Z"));
    expect(slot.toISOString()).toBe("2026-12-09T09:00:00.000Z");
  });

  it("explains failures in plain language", () => {
    const limited = explainHttpFailure({ providerLabel: "X", status: 429 });
    expect(limited.retry).toBe("safe");
    expect(limited.reason.toLowerCase()).toContain("slow down");
    const down = explainHttpFailure({ providerLabel: "Bluesky", status: 500 });
    expect(down.retry).toBe("ambiguous");
    expect(explainUnverified("Mastodon").reason).toContain("not marked published");
  });
});

describe("newsroom policy", () => {
  it("keeps suggest from publishing and caps autonomy", () => {
    expect(effectFor("suggest", "schedule")).toBe("record");
    expect(effectFor("approve_to_publish", "schedule")).toBe("queue");
    expect(effectFor("autonomous", "publish")).toBe("execute");
    expect(capAutonomy("autonomous", "approve_to_publish")).toBe("approve_to_publish");
  });

  it("penalizes banned hype in the voice score", () => {
    const score = scoreVoice("You will not believe this cup.", {
      tone: "dry",
      principles: [],
      avoid: ["you will not believe"],
      exemplars: ["The Guji lot landed still warm from the roaster."],
      avgLength: 80,
      learnedSummary: "",
    });
    expect(score.score).toBeLessThan(70);
    expect(score.notes.join(" ")).toMatch(/avoid/i);
  });
});

describe("text and quiet hours", () => {
  it("counts graphemes and bluesky link bytes", () => {
    expect(textLength("café", "grapheme")).toBe(4);
    expect(textLength("👩‍💻", "grapheme")).toBe(1);
    const facets = blueskyLinkFacets("See https://northwind.example");
    expect(facets[0]?.index.byteStart).toBe(4);
    expect(fitToLimit("one two three four", "x").length).toBeLessThanOrEqual(280);
  });

  it("moves a quiet-hour slot forward", () => {
    expect(isQuietHour(22, 21, 7)).toBe(true);
    expect(isQuietHour(10, 21, 7)).toBe(false);
    const night = new Date("2026-12-09T22:00:00Z");
    const shifted = shiftOutOfQuietHours(night, "UTC", 21, 7);
    expect(isQuietHour(shifted.getUTCHours(), 21, 7)).toBe(false);
  });
});
