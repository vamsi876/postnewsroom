/**
 * Display name for the product. UI, API docs, the CLI banner, and the MCP
 * server identify themselves from this object.
 * Package scope is `@postnewsroom/*`. The repository is github.com/vamsi876/postnewsroom.
 */
export const product = {
  name: "PostNewsroom",
  slug: "postnewsroom",
  repository: "https://github.com/vamsi876/postnewsroom",
  version: "0.2.0",
  tagline: "Your AI newsroom for social media: open-source, AI-agent-first alternative to Metricool.",
  pitch:
    "You edit. Agents file. Nothing is published until you approve the exact text, and a post is live only when a public link comes back.",
} as const;

export type Product = typeof product;
