import type { Autonomy, Scope } from "./access";

export type AgentStatus = "ready" | "preview" | "stub";

export type AgentSpec = {
  key: string;
  name: string;
  job: string;
  status: AgentStatus;
  scopes: Scope[];
  /** Hard ceiling. Trend scout cannot be set fully autonomous. */
  ceiling: Autonomy;
  defaultAutonomy: Autonomy;
  tools: string[];
};

export const agentRoster: readonly AgentSpec[] = [
  {
    key: "coordinator",
    name: "Editor",
    job: "Runs the desk. Turns a goal into assignments and hands them to the writers.",
    status: "ready",
    scopes: ["read", "draft"],
    ceiling: "approve_to_publish",
    defaultAutonomy: "approve_to_publish",
    tools: ["get_brand", "list_posts", "analytics_summary"],
  },
  {
    key: "planner",
    name: "Planner",
    job: "Builds the week’s budget of drafts from goals, pillars, and open slots.",
    status: "ready",
    scopes: ["read", "draft"],
    ceiling: "autonomous",
    defaultAutonomy: "approve_to_publish",
    tools: ["get_brand", "list_posts", "create_draft"],
  },
  {
    key: "creator",
    name: "Writer",
    job: "Writes a variant per network in the brand’s voice, then waits for the editor-in-chief.",
    status: "ready",
    scopes: ["read", "draft"],
    ceiling: "autonomous",
    defaultAutonomy: "approve_to_publish",
    tools: ["get_brand", "score_voice", "create_draft"],
  },
  {
    key: "brand_voice",
    name: "Copy desk",
    job: "Learns the brand voice from posts you shipped and from the edits you make.",
    status: "ready",
    scopes: ["read"],
    ceiling: "autonomous",
    defaultAutonomy: "autonomous",
    tools: ["get_brand", "list_posts", "score_voice"],
  },
  {
    key: "trend_scout",
    name: "Trend Scout",
    job: "Proposes timely drafts. Always stops in the approval queue.",
    status: "preview",
    scopes: ["read", "draft"],
    ceiling: "approve_to_publish",
    defaultAutonomy: "approve_to_publish",
    tools: ["get_brand", "create_draft"],
  },
  {
    key: "competitor_watch",
    name: "Competitor Watch",
    job: "Will brief you on competitor cadence once a source is connected.",
    status: "stub",
    scopes: ["read"],
    ceiling: "suggest",
    defaultAutonomy: "suggest",
    tools: ["get_brand"],
  },
  {
    key: "publisher",
    name: "Slot",
    job: "Sends the approved story, confirms a public link, and explains anything that did not go live.",
    status: "ready",
    scopes: ["read", "schedule", "publish"],
    ceiling: "autonomous",
    defaultAutonomy: "autonomous",
    tools: ["publish_due", "list_posts"],
  },
  {
    key: "inbox",
    name: "Inbox",
    job: "Drafts replies for the queue. Sends only when you, or a policy you set, allow it.",
    status: "ready",
    scopes: ["read", "reply"],
    ceiling: "autonomous",
    defaultAutonomy: "approve_to_publish",
    tools: ["list_inbox", "draft_reply", "send_reply"],
  },
  {
    key: "insights",
    name: "Insights",
    job: "Explains what ran and names the next story to assign.",
    status: "ready",
    scopes: ["read"],
    ceiling: "autonomous",
    defaultAutonomy: "suggest",
    tools: ["analytics_summary", "list_posts"],
  },
  {
    key: "connection_health",
    name: "Wire",
    job: "Checks tokens and warns every editor before an account goes dark.",
    status: "ready",
    scopes: ["read"],
    ceiling: "autonomous",
    defaultAutonomy: "autonomous",
    tools: ["connection_health"],
  },
] as const;

export function agentSpec(key: string): AgentSpec | undefined {
  return agentRoster.find((item) => item.key === key);
}

export const webhookEvents = [
  "post.published",
  "post.needs_attention",
  "approval.requested",
  "approval.invalidated",
  "inbox.reply_drafted",
  "connection.expiring",
] as const;

export type WebhookEvent = (typeof webhookEvents)[number];
