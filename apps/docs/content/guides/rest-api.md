---
title: REST API
description: Keys, cookies, error codes, Redis rate limits, clientKey, and the list caps.
---

The API listens on port 4000. Locally that is `http://127.0.0.1:4000`. Compose publishes it on `127.0.0.1:4000`. Every JSON error looks like `{ "error": { "code": "VALIDATION", "message": "…" } }`. A 500 message is generic. The log line stores the error name, not the stack you sent.

## Authentication

Send `Authorization: Bearer nr_…` or the `nr_session` cookie. API keys are stored as SHA-256 hashes. The raw token is returned once, from `POST /v1/api-keys`.

Cookie mutations also send `x-csrf-token` equal to the `nr_csrf` cookie. These paths skip that check: `/v1/auth/*`, `/v1/public/*`, and `/health`.

Keys and sessions are not interchangeable on every route.

| `x-auth` in the reference | Who can call it |
|---|---|
| `public` | Anyone |
| `either` | API key or session, with the scope on the operation |
| `api-key` | API key only. MCP is this |
| `manager` | Owner or admin session. An API key is rejected |

Scopes are `read`, `draft`, `schedule`, `publish`, `reply`, and `spend`. A key’s scopes are the ones you ticked. The desk starts a new key at `read` and `draft`.

## Rate limits

Limits are counted in Redis (`INCR` plus a TTL) and shared across API replicas. If Redis cannot be reached, the response is 503 and sign-in says the rate limiter is unreachable.

| Caller | Limit |
|---|---|
| Login, register, and demo, per IP | 30 per 60 seconds |
| Per email on those routes | 8 per 60 seconds |
| Authenticated actor | 300 per 60 seconds |

The header is `x-ratelimit-remaining`. The message after the cap is “Too many attempts. Wait a minute and try again.” The client IP is the last `X-Forwarded-For` hop only when `TRUST_PROXY=true`. Otherwise every caller shares the bucket named `local`. Set `TRUST_PROXY` only behind a proxy you control.

Body size is 1 MB, and 12 MB for `/mcp` and `/v1/media`. Larger bodies are 413 `VALIDATION`.

## Idempotency

Send `clientKey` on `POST /v1/posts`. The pair `(brandId, clientKey)` is unique. A repeat returns the existing post. Publish targets have their own idempotency key so a retry does not create a second network post when the first create already landed. See [verified publishing](/concepts/verified-publishing).

## Pagination

There is no cursor. The caps are posts 200, approvals 100, agent runs 40, audit 200, notifications 40, and webhook delivery 25. Inbox has no take cap. Analytics JSON defaults to the last 30 days and accepts `from` and `to`. The CSV and PDF routes accept `from` and `to` and then ignore them. They always use the last 30 days.

## Error codes

| Code | Typical status | When |
|---|---|---|
| `VALIDATION` | 400 or 413 | The body, query, or file does not match. |
| `AUTH` | 401 | Missing or unknown key or session. |
| `CSRF` | 403 | Cookie write without `x-csrf-token`. |
| `FORBIDDEN` | 403 | The role or the share does not allow it. |
| `RATE_LIMIT` | 429 | The Redis counter is over the cap. |
| `NOT_FOUND` | 404 | That id is not in this workspace. |
| `CONFLICT` | 409 | Already decided, or a unique field collided. |
| `STALE_APPROVAL` | 409 | The draft changed after it was shared or approved. |
| `APPROVAL_REQUIRED` | 409 | Schedule or publish before the hash is approved. |
| `LOCKED` | 409 | This post already reached a network. Start a new draft. |
| `BUDGET` | 402 | The model spend is over `dailyBudgetCents`. |
| `LLM` | 400 or 502 | The model is not configured, or the provider returned an error. |
| `AGENT` | 400 | The run is nested too deep, or that built-in agent is not implemented. |
| `WORKSPACE` | 400 | No workspace for this actor. |
| `INTERNAL` | 500 | Unexpected failure. The message is generic. |

A 503 with the rate-limiter message means Redis is down, not that you sent a bad body.
