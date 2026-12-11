<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/social/readme-hero-dark.png" />
    <img alt="PostNewsroom: your AI newsroom for social media" src="brand/social/readme-hero-light.png" width="100%" />
  </picture>
</p>

<h1 align="center">PostNewsroom</h1>

<p align="center">
  <strong>Your AI newsroom for social media: open-source, AI-agent-first alternative to Metricool.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-FF5A28" /></a>
  <a href="https://github.com/vamsi876/postnewsroom/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/vamsi876/postnewsroom/ci.yml?branch=main" /></a>
  <a href="https://github.com/vamsi876/postnewsroom/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/vamsi876/postnewsroom" /></a>
  <a href="CONTRIBUTING.md"><img alt="Contributions welcome" src="https://img.shields.io/badge/contributions-welcome-5A5CF2" /></a>
</p>

<p align="center">
  You edit. Agents file. A post is scheduled only after you approve the exact text, and it is marked published only when a public link comes back.
</p>

## Desk

![Home](docs/screenshots/desk.png)

![Write](docs/screenshots/compose.png)

![Approvals](docs/screenshots/approvals.png)

## What this edition does

| | PostNewsroom |
|---|---|
| License | [AGPL-3.0](LICENSE) |
| Where it runs | Your Node process, Postgres, and Redis |
| Published | Only after the adapter stores a public permalink |
| Approval | Bound to the draft hash. An edit invalidates it |
| Live network adapters | Bluesky, Mastodon, X (text), LinkedIn (text, image, video), Threads, Instagram, Facebook Pages, YouTube and Shorts, TikTok, Pinterest images, Google Business. You supply the app credentials |
| Practice accounts | Every network can also publish inside this server, with a demo.social link |
| Model | Built-in demo, or OpenAI-compatible, Anthropic, xAI, or Ollama |
| Interfaces | REST (`/docs`), MCP (`POST /mcp`), and the `postnewsroom` CLI |
| Tokens at rest | AES-256-GCM. API keys and sessions are SHA-256 hashes |

Design system built on Material Design 3. The logo, palette, and mascots are original. PostNewsroom is not affiliated with or endorsed by Google.

## Quick start

```bash
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
docker compose up
```

Register the first account. That person is the owner, and registration then closes. Demo sign-in is off.

Local demo, with the seeded desk:

```bash
POSTGRES_PASSWORD=postnewsroom docker compose -f docker-compose.yml -f docker-compose.demo.yml up
```

Open http://localhost:3000 and choose **Open the demo desk**. The seeded sign-in is `ava@northwind.studio` / `pilot-demo` while the demo flags are on. Compose binds the ports to `127.0.0.1`.

Images: `ghcr.io/vamsi876/postnewsroom` (`linux/amd64` and `linux/arm64`). One-click notes: [docs/DEPLOY.md](docs/DEPLOY.md).

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/vamsi876/postnewsroom)
[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/github?repo=vamsi876/postnewsroom)

Without Docker: Node 22, Postgres 16, Redis 7.

```bash
cp .env.example .env
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

More detail is in [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md).

## Agents and MCP

| Agent | What you press | What it does |
|---|---|---|
| Scoop | Assign the week | Turns a goal into drafts and leaves them for approval |
| Slate | Plan the week | Fills drafts from the brand's pillars |
| Quill | Write a draft | Writes in the saved voice and waits |
| Echo | Draft replies | Holds complaints and instruction-like comments for a person |
| Ledger | Summarize results | Explains the numbers it was given |
| Scout | Suggest timely posts | Always waits for approval. No live trend feed in this edition |
| Beacon | Check connections | Warns admins before a token expires |

Competitor watch is a stub and does not invent numbers.

```bash
POSTNEWSROOM_URL=http://127.0.0.1:4000 POSTNEWSROOM_API_KEY=nr_... pnpm cli brands
```

MCP is `POST /mcp` with `Authorization: Bearer nr_…`. The tool list includes `upload_media`. Setup notes: [docs/MCP.md](docs/MCP.md).

## Not in this edition

Link-in-bio, ads, a live competitor feed, X image upload, and Pinterest video. See [docs/ROADMAP.md](docs/ROADMAP.md). Network setup is in [docs/networks](docs/networks/).

## Docs

Developer docs (guides, the generated API reference, and MCP): [vamsi876.github.io/postnewsroom](https://vamsi876.github.io/postnewsroom/). On your machine, `pnpm docs` serves the same site at http://localhost:3001.

- [Self-hosting](docs/SELF_HOSTING.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Agents](docs/AGENTS.md)
- [Brand](brand/BRAND-GUIDE.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md)
