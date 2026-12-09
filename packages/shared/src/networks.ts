export const providerIds = [
  "bluesky",
  "mastodon",
  "x",
  "linkedin",
  "instagram",
  "facebook",
  "tiktok",
  "youtube",
  "pinterest",
  "threads",
  "google_business",
] as const;

export type ProviderId = (typeof providerIds)[number];

export type LengthMode = "grapheme" | "codepoint";

export type ProviderSpec = {
  id: ProviderId;
  label: string;
  limit: number;
  length: LengthMode;
  /** ready = official API adapter. stub = interface only, demo accounts still publish in demo mode. */
  adapter: "ready" | "stub";
  auth: "app_password" | "token" | "oauth1" | "oauth2" | "none";
};

export const providers: readonly ProviderSpec[] = [
  { id: "bluesky", label: "Bluesky", limit: 300, length: "grapheme", adapter: "ready", auth: "app_password" },
  { id: "mastodon", label: "Mastodon", limit: 500, length: "codepoint", adapter: "ready", auth: "token" },
  { id: "x", label: "X", limit: 280, length: "codepoint", adapter: "ready", auth: "oauth1" },
  { id: "linkedin", label: "LinkedIn", limit: 3000, length: "codepoint", adapter: "ready", auth: "oauth2" },
  { id: "instagram", label: "Instagram", limit: 2200, length: "codepoint", adapter: "ready", auth: "oauth2" },
  { id: "facebook", label: "Facebook", limit: 5000, length: "codepoint", adapter: "ready", auth: "oauth2" },
  { id: "tiktok", label: "TikTok", limit: 2200, length: "codepoint", adapter: "ready", auth: "oauth2" },
  { id: "youtube", label: "YouTube", limit: 5000, length: "codepoint", adapter: "ready", auth: "oauth2" },
  { id: "pinterest", label: "Pinterest", limit: 500, length: "codepoint", adapter: "ready", auth: "oauth2" },
  { id: "threads", label: "Threads", limit: 500, length: "codepoint", adapter: "ready", auth: "oauth2" },
  { id: "google_business", label: "Google Business", limit: 1500, length: "codepoint", adapter: "ready", auth: "oauth2" },
] as const;

export function providerSpec(id: string): ProviderSpec | undefined {
  return providers.find((item) => item.id === id);
}

export function isProviderId(id: string): id is ProviderId {
  return providers.some((item) => item.id === id);
}
