# Roadmap

PostNewsroom is the open-source, AI-agent-first alternative to Metricool: a newsroom you host, where agents file copy and you are the editor-in-chief.

## v0.1 — this release

- Docker Compose, workspaces, brands, roles (owner, admin, editor, analyst, client, viewer).
- Composer, per-network limits and previews, media upload, calendar with drag-to-reschedule.
- Verified publishing for Bluesky, Mastodon, X (text), LinkedIn (text, images, video), Threads, Instagram, Facebook Pages, YouTube including Shorts, TikTok, Pinterest images, and Google Business Profile. Each live adapter uses credentials from an app you own. Demo wires remain for every network.
- Idempotent retries, plain-language failures, wire health warnings to every admin.
- Approval queue bound to a content hash, plus client links that do not need an account.
- Agent desk: Editor, Planner, Writer, Copy desk, Inbox, Insights, Slot, Wire. Trend scout is a preview and always queued. Competitor watch is an honest stub.
- Custom agents (prompt, tools, scopes, cron).
- MCP, REST + OpenAPI, CLI, webhooks, API keys with scopes.
- Audit log, guardrails, encrypted tokens, rate limits, CSRF.
- Analytics with CSV and a one-page PDF. Demo seed so the desk looks alive without a network or a model key.

## Next

- Mastodon-class networks people asked for (Telegram, Discord).
- X image upload and Pinterest video.
- Inbox coverage on every network that allows replies, including storing Bluesky parent cids.
- External trend sources and competitor profiles, still behind the same approval rule.
- Richer brand-voice memory and a Monday digest of the queue.
- Link-in-bio pages.
- Report templates that a client can read without reformatting.

## Later

- Ads next to organic.
- Crisis and sentiment flags in the inbox.
- A plug-in manifest so an outside agent (LangGraph, n8n, a Grok bot) joins the desk under the same scopes.
- A hosted cloud with cancellation that is as easy as signup. Not before the publishing rules are boringly reliable.

## Explicitly not paywalled

Approvals, roles, client links, the API, the MCP server, and the CLI stay in the AGPL edition. A future host may charge for uptime. It may not charge extra to let a second person approve a post.
