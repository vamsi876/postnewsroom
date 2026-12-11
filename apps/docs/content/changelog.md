---
title: Changelog
description: What changed in 0.2.0, in the words of the code that shipped.
---

Versions follow the package version in `packages/shared/src/product.ts`. This package is not published to npm. You run it from source or from `ghcr.io/vamsi876/postnewsroom`.

## 0.2.0

Official adapters for the networks that 0.1 left unfinished: Threads, Instagram, Facebook Pages, YouTube and Shorts, TikTok, Pinterest, and Google Business, alongside Bluesky, Mastodon, X, and LinkedIn. X still does not upload images. Pinterest still does not upload video. Threads refuses video. Instagram refuses a text-only post.

Rate limits moved to Redis and are shared across API replicas. If Redis is down, sign-in and the limited routes return 503. Outbound webhook, model, and provider requests pin the address they resolved. Client members can approve only a post shared with them, and the share is bound to the content hash.

Production Compose turns demo accounts, demo sign-in, and the seed off, requires `POSTGRES_PASSWORD`, binds ports to localhost, and refuses the default database password and the public development encryption key when `NODE_ENV=production`. The image is published to GHCR for amd64 and arm64. `render.yaml` and the Railway notes in `docs/DEPLOY.md` are the one-click paths.

The model budget is charged inside a transaction with an advisory lock. A second replica cannot overspend the daily cap. Quiet hours and the daily post and reply caps are still stored and not enforced.

## 0.1.0

The first public tree: the desk, the approval hash, Bluesky, Mastodon, X, and LinkedIn adapters, MCP, the CLI, webhooks, and the demo seed. The OpenAPI document at `/openapi.json` was a stub in that tree. 0.2 replaces it with a document generated from the route table.
