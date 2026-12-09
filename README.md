<p align="center">
  <img src="docs/logo.svg" alt="PostNewsroom" width="96" />
</p>

<h1 align="center">PostNewsroom</h1>

<p align="center">
  <strong>The open-source, AI-agent-first alternative to Metricool.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-b42318" /></a>
  <a href="https://github.com/vamsi876/postnewsroom/actions"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/vamsi876/postnewsroom/ci.yml?branch=main" /></a>
  <a href="https://github.com/vamsi876/postnewsroom/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/vamsi876/postnewsroom" /></a>
  <a href="CONTRIBUTING.md"><img alt="Contributions welcome" src="https://img.shields.io/badge/contributions-welcome-1c1714" /></a>
</p>

An AI newsroom for your social accounts. A desk of agents writes, plans, and replies. You are the editor-in-chief: nothing is published until you approve the exact text, and a post is live only when a public link comes back.

Self-host it. AGPL-3.0. No per-brand tax, and approvals are not a paid tier.

The display name lives in [`packages/shared/src/product.ts`](packages/shared/src/product.ts). Package scope is `@postnewsroom/*`. Repository: https://github.com/vamsi876/postnewsroom.

![Landing](docs/screenshots/landing.png)

## The desk

![The desk](docs/screenshots/desk.png)

| | Metricool | Postiz | Mixpost Lite | PostNewsroom |
|---|---|---|---|---|
| Who does the work | A person, plus a metered assistant | A copilot on a scheduler | A person | A newsroom of agents, you edit |
| Published means live | Users report posts marked published that never appeared | Status flag | Status flag | Only after a public permalink |
| Retries | Double-posts show up in reviews | Standard jobs | Standard jobs | Lookup first, or stop. Never a second copy |
| Approvals | Advanced plan and above | Present, not version-bound | Paid | In this edition, bound to the exact draft |
| Your model | Theirs | Mostly OpenAI | Paid | OpenAI-compatible, Anthropic, xAI, Ollama, or none |
| MCP, API, CLI | MCP on their cloud. API is paid | Yes | Paid Pro | Self-hosted, including direct media upload |
| X and LinkedIn | Paid add-ons | Your app, self-hosted | X in Lite, LinkedIn paid | Your app credentials, no per-account tax |
| License | Proprietary | AGPL-3.0 | MIT, features withheld | AGPL-3.0, governance included |

## Quickstart

```bash
docker compose up
```

Open http://localhost:3000 and choose **Open the demo desk**.

Seeded editor-in-chief: `ava@northwind.studio` / `pilot-demo`. The demo never calls a network or a model.

Without Docker: Node 22, Postgres 16, Redis 7. Copy `.env.example` to `.env`, then `pnpm install && pnpm db:generate && pnpm db:migrate && pnpm db:seed && pnpm dev`.

Details: [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md).

## What you can run today

![Compose](docs/screenshots/compose.png)

![Calendar](docs/screenshots/calendar.png)

![Copy queue](docs/screenshots/approvals.png)

- Workspaces, brands, and roles: owner, admin, editor, analyst, client, viewer.
- Bluesky and Mastodon adapters, plus X and LinkedIn against the official APIs with credentials you supply. Other networks are demo wires or honest stubs.
- Composer with per-network limits and previews, media upload, and a week calendar you can drag.
- A publisher that retries safely, names the failure, and warns every admin before a token dies.
- One copy queue. Client links do not need an account. Editing the draft cancels the approval.
- The desk: Editor, Planner, Writer, Copy desk, Inbox, Insights, Slot, and Wire. Trend scout always waits for you. Competitor watch does not invent numbers.
- MCP, REST with OpenAPI at `/docs`, a `postnewsroom` CLI, webhooks, and scoped API keys (`read`, `draft`, `schedule`, `publish`, `reply`, `spend`).
- Audit log, encrypted tokens, rate limits, CSRF.

![Agents](docs/screenshots/agents.png)

![Inbox](docs/screenshots/inbox.png)

![What ran](docs/screenshots/analytics.png)

## Agents, MCP, and the CLI

- [The desk](docs/AGENTS.md)
- [MCP setup](docs/MCP.md). Server name `postnewsroom`, `POST /mcp`, direct `upload_media`.
- CLI: `POSTNEWSROOM_URL` and `POSTNEWSROOM_API_KEY`, binary `postnewsroom`.

```bash
POSTNEWSROOM_URL=http://127.0.0.1:4000 POSTNEWSROOM_API_KEY=nr_... pnpm cli brands
```

## Not in this issue

Link-in-bio, network-wide hashtags, ads, competitor feeds, and live adapters for Instagram, Facebook, TikTok, YouTube, Pinterest, Threads, and Google Business. The desk lists them as stubs instead of pretending. See [docs/ROADMAP.md](docs/ROADMAP.md).

## Why AGPL

This is a server. The part worth copying is the agent desk and the publishing rules. AGPL-3.0 keeps self-hosting free and requires anyone who modifies the software and offers it over a network to share their source with those users. Mixpost’s MIT edition withholds the real product. We would rather ship the governance in the open edition.

## Docs

The map is [docs/README.md](docs/README.md).

- [Self-hosting](docs/SELF_HOSTING.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Agents](docs/AGENTS.md)
- [MCP](docs/MCP.md)
- [Releasing](docs/RELEASING.md)
- [Research](docs/RESEARCH.md) and the [roadmap](docs/ROADMAP.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md)

<p align="center">
  <a href="https://star-history.com/#vamsi876/postnewsroom&Date">
    <img alt="Star history" src="https://api.star-history.com/svg?repos=vamsi876/postnewsroom&type=Date" />
  </a>
</p>
