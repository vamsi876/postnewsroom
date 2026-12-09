# PostNewsroom — Brand Strategy

Version 1.0 · December 2026 · Owner: Vamsi Krishna · Repo: https://github.com/vamsi876/postnewsroom

## 1. What we are

PostNewsroom is an **open-source, self-hostable, AI-agent-first social media manager**. A team of AI agents (editor, planner, writer, inbox, analyst, trend scout, connection checker) does the work; you are the **editor-in-chief** who approves. It is the open, agent-first alternative to Metricool.

**Category:** social media management (plan, publish, reply, report).
**Difference:** agents do the work, posts are verified live, nothing is paywalled, and outside AI agents can drive it via MCP / API / CLI.

## 2. Research (only sources opened for this document)

| Finding | Source |
| --- | --- |
| Incumbent promise is "plan, measure and manage it all in one tool", organised around Planner, Analytics, Reporting, Inbox, Flows, Smartlinks, Campaigns; the pitch is time saved ("12 hours back") and a human tone ("as human as you are"). It has a free plan plus paid Starter/Advanced tiers; API access and Zapier sit on the Advanced plan. | https://metricool.com/ (opened) |
| Material 3 organises style into reference, system and component **design tokens** (`md.ref.*`, `md.sys.*`, `md.comp.*`); tokens are named for use, not value, and support contexts such as dark theme. We mirror this. | https://m3.material.io/foundations/design-tokens/overview (opened) |
| GitHub's brand toolkit treats mascots as community-facing characters: use them **sparingly**, never as space fillers, and not to explain, interrupt, sell or train. Mona has dark-mode and AI/Agents variants. | https://brand.github.com/graphic-elements/mascots (search excerpt read) |
| 2026 branding trend: personality-led identities, saturated colour and hand-drawn warmth stand out in categories dominated by muted minimalism. | https://www.creativereview.co.uk/article/the-best-branding-of-the-year-2026/4v20ja0ynhcs9tafj7k4q2p4cr (search excerpt read) |
| Dev-tool branding in 2026 is saturated with dark backgrounds, violet/green gradients and terminal windows; advice: one bold idea, a mark that comes from the product, a type and colour system that works in dark mode, and a first screen that proves the main claim. Mascots "can wait" at seed stage. | https://hackernoon.com/dev-tools-dont-need-a-prettier-logo-they-need-one-bold-branding-idea (search excerpt read) |
| Named characters are common in dev tools and open-source (Bun, CodeRabbit, Discord's Wumpus, Firefox's Kit, OpenClaw's Molty). | https://svgapp.ai/app-mascots/ (search excerpt read) |
| A 2026 YC brand built a **family of four mascots** for an AI teammate, with a calm wordmark that the characters play around, and an approve-with-one-tap UI on the site. | https://baked.design/work/opentag/ (search excerpt read) |
| Font licences verified from upstream files: Outfit = SIL OFL 1.1; Roboto (v3) = SIL OFL 1.1; Roboto Mono = SIL OFL 1.1; Material Web, Material Design Icons/Symbols and material-color-utilities = Apache-2.0. | `OFL.txt` / `LICENSE` files in each GitHub repo (fetched) |

Note: the Postiz repository page was opened but returned only its tagline ("the ultimate agentic social media scheduling tool"), so no feature claims about it are made here. Do a proper competitor teardown (Buffer, Postiz, Mixpost, Hootsuite) before publishing comparison tables.

### What the research means for us
1. **Differentiate against the dark-terminal sameness.** Dev tools look alike; a friendly, colourful, light-first identity stands out and matches the 2026 personality trend.
2. **The product is the proof.** Show a verified-live post and an approval queue on the first screen, not a gradient.
3. **Mascots, but disciplined.** A named crew fits an "AI newsroom", and GitHub's guidance (sparingly, never to sell or interrupt) is our usage rule.
4. **Tokens first.** Material 3 token structure lets any app, plugin or MCP client theme itself consistently.

## 3. Positioning

> For solo creators, small teams and agencies who want to stay on top of social media without living in it, **PostNewsroom** is the open-source AI newsroom that plans, writes, publishes, replies and reports. Unlike Metricool and other closed tools, it is self-hostable, agent-first, verifies every post is live, and keeps you in control with approvals.

**Reasons to believe:** posts verified live after publishing; guardrails and approvals; MCP / API / CLI for outside agents; self-host; nothing paywalled.

## 4. Audience

| Segment | Need | Message |
| --- | --- | --- |
| Indie makers, open-source maintainers | Announce releases without a tool subscription | "Self-host it. Nothing paywalled." |
| Small teams and creators | Consistent posting in their own voice | "You edit. Agents file." |
| Agencies and AI-builders | Many brands, automation, outside agents | "Your agents can drive it: MCP, API, CLI." |
| Self-hosters / privacy-minded | Own the data and tokens | "Runs on your box." |

## 5. Messaging

- **Tagline (primary):** Your AI newsroom for social media.
- **Short:** You edit. Agents file.
- **Alternates:** Social media, staffed. · Approve it. They'll publish it. · The open newsroom for your socials.
- **Boilerplate:** PostNewsroom is the open-source, AI-agent-first social media manager. A team of AI agents plans, writes, publishes, replies and reports; you approve. Self-host it for free, nothing paywalled.

**Pillars**
1. **A newsroom, not a scheduler.** Named agents with clear jobs.
2. **Trust by default.** Verified live, approvals, guardrails, undo.
3. **Open all the way.** Open source, self-hostable, MCP/API/CLI.
4. **Effortless.** One clear action per screen; plain words; no manual (see "Zero-guide UX principles" in BRAND-GUIDE.md).

## 6. Personality and tone

Plain, honest, friendly, calm. Never claim "published" until it is. Lead with failures and give the fix. No hype, no exclamation marks, no jargon. The newsroom metaphor lives in the brand (names, art, launch copy); **UI labels say exactly what happens** ("Schedule post", not "Slot").

## 7. Competitor contrast

| | Closed suites (e.g. Metricool) | PostNewsroom |
| --- | --- | --- |
| Hosting | SaaS only | Self-host or run anywhere |
| Pricing | Free tier plus paid tiers; API on top tier (per their site) | Nothing paywalled |
| AI | Assistant that sparks ideas | Agents that do the work, you approve |
| Automation | Zapier / API (Advanced plan) | MCP, API and CLI for any agent |
| Proof | Dashboards | Posts verified live |
| Look | Corporate | Friendly, colourful, original, open |

## 8. Visual strategy

Material Design 3 conventions (tokens, tonal palettes, shape, elevation, motion, type scale) for craft and consistency; an **original** palette (Signal orange, Indigo, Teal, Sun), logo and mascots. Roboto + Outfit fonts. Never Google's logo, four-colour sequence, G shapes or Google Sans.

**Mascots:** hero Scoop plus six agents; each hue owns a department. Use in empty states, onboarding, success and error moments, launch art. Never in dense tables, never instead of the logo, never to sell or interrupt a flow.

## 9. Launch channels

1. **GitHub** — README hero, social preview, topics, a short demo GIF of approve → verified live.
2. **Hacker News "Show HN"**, **Product Hunt**, r/selfhosted, r/opensource.
3. **X and Bluesky / Mastodon / LinkedIn** — dogfood: PostNewsroom posts its own launch and the verification receipts.
4. **MCP and agent directories** — list the MCP server and CLI.
5. **Dev content** — "How agents run my social media", build-in-public, short mascot stickers for the community.

## 10. Risks and next steps
- Run a full trademark search (name and mark) before registering.
- Keep claims factual: compare to competitors only with sources checked at publication time.
- Test the mark at 16 px in real browser tabs, and run a short usability test of the Zero-guide principles.
