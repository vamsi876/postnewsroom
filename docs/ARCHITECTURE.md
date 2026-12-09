# Architecture

PostNewsroom is a TypeScript monorepo. The display name and one-line pitch live in `packages/shared/src/product.ts`.

```mermaid
flowchart TB
  subgraph clients [Clients]
    web[Next.js desk]
    cli[postnewsroom CLI]
    mcp[MCP clients]
  end
  web --> api[Hono API]
  cli --> api
  mcp --> api
  api --> gov[Scopes, hash-bound approvals, guardrails, audit]
  gov --> agents[Agent desk]
  gov --> pub[Publisher]
  agents --> llm[Demo, OpenAI-compatible, Anthropic, xAI, Ollama]
  pub --> adapters[Bluesky, Mastodon, X, LinkedIn, Meta, YouTube, TikTok, Pinterest, Google Business, demo]
  api --> pg[(Postgres)]
  pub --> pg
  worker[BullMQ worker] --> pub
  worker --> redis[(Redis)]
  api --> redis
```

## Processes

| Piece | Role |
|---|---|
| `apps/web` | The desk. Talks only to `/backend/*`, which proxies to the API at runtime so cookies stay first-party. |
| `apps/api` | Auth, REST, OpenAPI, and a stateless MCP endpoint at `/mcp`. |
| `apps/worker` | A BullMQ scheduler. Every tick publishes due targets, delivers webhooks, and runs due custom agents. |
| `apps/cli` | `postnewsroom`, a thin client of the REST and MCP APIs. |
| `packages/shared` | Networks, scopes, the content hash, publish decisions, voice score. |
| `packages/server` | Adapters, the publisher, agents, encryption. |
| `packages/db` | Prisma and Postgres. |

## Verified publishing

`decidePublishStep` is the rule, and it is unit-tested:

- If we already stored a network id, or the network can show us that record, we only confirm.
- If a previous attempt reached a network that cannot be looked up, we stop and explain. We do not send a second copy.
- A target becomes `PUBLISHED` only when confirm returns a public permalink. Anything else is `NEEDS_ATTENTION` with a reason and a fix.
- Bluesky uses a stable record key derived from the idempotency key and checks `getRecord` first. Mastodon sends `Idempotency-Key`. X and LinkedIn cannot be searched by our key, so an attempt that might have landed is never retried blindly.

## Governance

API keys and agents carry scopes: `read`, `draft`, `schedule`, `publish`, `reply`, `spend`. Human roles map onto those scopes. Analysts can read. Editors can draft and schedule. Publishing a due, approved post is the worker’s job.

`contentHash` covers body, per-network cuts, media ids, and account ids. It does not cover the clock, so dragging a story on the calendar does not kill an approval. Editing the words does.

Tokens and model keys are AES-256-GCM. Session cookies are `nr_session` (httpOnly) and `nr_csrf`. Cookie mutations must echo the CSRF token. Bearer keys skip CSRF and are rate-limited.

## Agents

Built-ins are code, not rows: Editor, Planner, Writer, Copy desk, Inbox, Insights, Slot, Wire, Trend scout (preview, ceiling is approve-to-publish), Competitor watch (stub). Custom agents are a prompt, a tool list, scopes, and a cron. The demo model is deterministic and needs no key. Point settings at an OpenAI-compatible base URL, Anthropic, xAI, or Ollama when you want a real model.

## What is stubbed

X still does not upload images. Bluesky replies need a parent cid we do not store yet. Pinterest does not upload video. Competitor numbers are not invented. Networks that cannot be searched by our idempotency key stop in needs-attention if a create reached them and we never stored an id, so a retry cannot double-post. Instagram, Threads photos, TikTok photos, and Google Business photos need `APP_URL` to be a public https address because those APIs download the file.
