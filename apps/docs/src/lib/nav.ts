export type NavItem = { title: string; href: string };
export type NavGroup = { title: string; items: NavItem[] };

export const guideNav: NavGroup[] = [
  {
    title: "Get started",
    items: [
      { title: "Overview", href: "/" },
      { title: "Quickstart", href: "/quickstart" },
    ],
  },
  {
    title: "Concepts",
    items: [
      { title: "Workspaces", href: "/concepts/workspaces" },
      { title: "Brands", href: "/concepts/brands" },
      { title: "Accounts", href: "/concepts/accounts" },
      { title: "Posts", href: "/concepts/posts" },
      { title: "Approvals", href: "/concepts/approvals" },
      { title: "Verified publishing", href: "/concepts/verified-publishing" },
    ],
  },
  {
    title: "Guides",
    items: [
      { title: "REST API", href: "/guides/rest-api" },
      { title: "Webhooks", href: "/guides/webhooks" },
      { title: "CLI", href: "/guides/cli" },
      { title: "Networks", href: "/guides/networks" },
      { title: "Self-hosting", href: "/guides/self-hosting" },
      { title: "Security", href: "/guides/security" },
      { title: "Contributing", href: "/guides/contributing" },
    ],
  },
];

export const agentNav: NavGroup[] = [
  {
    title: "The desk",
    items: [
      { title: "Agents", href: "/agents" },
      { title: "Guardrails", href: "/agents/guardrails" },
      { title: "Approval queue", href: "/agents/approval-queue" },
      { title: "Bring your own model", href: "/agents/models" },
    ],
  },
  {
    title: "MCP",
    items: [{ title: "Connect a client", href: "/agents/mcp" }],
  },
];

export const changelogNav: NavGroup[] = [
  {
    title: "Releases",
    items: [{ title: "Changelog", href: "/changelog" }],
  },
];

export type Section = "docs" | "api" | "agents" | "changelog";

export function sectionFor(href: string): Section {
  if (href.startsWith("/api-reference")) return "api";
  if (href.startsWith("/agents")) return "agents";
  if (href === "/changelog") return "changelog";
  return "docs";
}

export function navFor(section: Section, apiNav: NavGroup[]): NavGroup[] {
  if (section === "api") return apiNav;
  if (section === "agents") return agentNav;
  if (section === "changelog") return changelogNav;
  return guideNav;
}

export function flatNav(groups: NavGroup[]): NavItem[] {
  return groups.flatMap((group) => group.items);
}
