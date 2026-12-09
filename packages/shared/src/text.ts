import { providerSpec, type LengthMode, type ProviderId } from "./networks";

export function textLength(text: string, mode: LengthMode): number {
  if (mode === "grapheme") {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    let count = 0;
    for (const _ of segmenter.segment(text)) count += 1;
    return count;
  }
  return [...text].length;
}

export function providerLength(text: string, provider: ProviderId): number {
  const spec = providerSpec(provider);
  return textLength(text, spec?.length ?? "codepoint");
}

export function overLimit(text: string, provider: ProviderId): number {
  const spec = providerSpec(provider);
  if (!spec) return 0;
  return Math.max(0, providerLength(text, provider) - spec.limit);
}

/** Trim on a word boundary so a variant fits the network. */
export function fitToLimit(text: string, provider: ProviderId): string {
  const spec = providerSpec(provider);
  if (!spec) return text;
  if (providerLength(text, provider) <= spec.limit) return text.trim();
  const words = text.trim().split(/\s+/);
  let next = "";
  for (const word of words) {
    const candidate = next ? `${next} ${word}` : word;
    if (providerLength(candidate, provider) > spec.limit - 1) break;
    next = candidate;
  }
  const ellipsis = "…";
  if (!next) {
    const chars = [...text];
    return chars.slice(0, Math.max(1, spec.limit - 1)).join("") + ellipsis;
  }
  return `${next}${ellipsis}`;
}

export type BlueskyFacet = {
  index: { byteStart: number; byteEnd: number };
  features: { $type: "app.bsky.richtext.facet#link"; uri: string }[];
};

/** Bluesky facets use UTF-8 byte offsets, not character indexes. */
export function blueskyLinkFacets(text: string): BlueskyFacet[] {
  const facets: BlueskyFacet[] = [];
  const pattern = /https?:\/\/[^\s)]+/g;
  for (const match of text.matchAll(pattern)) {
    const value = match[0];
    const index = match.index ?? 0;
    const encoder = new TextEncoder();
    const start = encoder.encode(text.slice(0, index)).length;
    const end = encoder.encode(text.slice(0, index + value.length)).length;
    facets.push({
      index: { byteStart: start, byteEnd: end },
      features: [{ $type: "app.bsky.richtext.facet#link", uri: value }],
    });
  }
  return facets;
}
