/**
 * Display name for the product. UI, API docs, the CLI banner, and the MCP
 * server identify themselves from this object.
 * Package scope is `@postnewsroom/*`. The repository is github.com/vamsi876/postnewsroom.
 */
export const product = {
  name: "PostNewsroom",
  slug: "postnewsroom",
  repository: "https://github.com/vamsi876/postnewsroom",
  tagline: "The open-source, AI-agent-first alternative to Metricool.",
  pitch:
    "An AI newsroom for your social accounts. Editors, planners, and writers draft the week. You are the editor-in-chief: nothing is published until you approve the exact text, and a post is live only when a public link comes back.",
} as const;

export type Product = typeof product;
