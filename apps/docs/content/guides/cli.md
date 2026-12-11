---
title: CLI
description: The postnewsroom commands, what posts:create omits, and why media uploads are rejected.
---

The binary name is `postnewsroom`. In this repo you run it with pnpm, because the package points at the TypeScript entry.

```bash
POSTNEWSROOM_URL=http://127.0.0.1:4000 POSTNEWSROOM_API_KEY=nr_... pnpm cli brands
```

`POSTNEWSROOM_URL` defaults to `http://127.0.0.1:4000`. `POSTNEWSROOM_API_KEY` is required for every command except `help`.

## Commands

| Command | Calls | Notes |
|---|---|---|
| `brands` | `GET /v1/brands` | |
| `accounts` | `GET /v1/accounts` | |
| `posts` | `GET /v1/posts` | |
| `posts:create --brand <id> --body "text"` | `POST /v1/posts` | Optional `--title`. Does not send `accountIds`, `scheduledAt`, or `clientKey`. |
| `status <postId>` | `GET /v1/posts/:id` | |
| `approvals` | `GET /v1/approvals` | |
| `media <file>` | `upload_media` over MCP | See the mime note below. |
| `agent <key> --brand <id> --idea "text"` | `POST /v1/agents/:key/run` | |
| `analytics --brand <id>` | `GET /v1/analytics` | Last 30 days. |

## Media mime

`media` sends the file as `application/octet-stream`. `upload_media` accepts only `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `video/mp4`, and `text/plain`. A PNG uploaded by the CLI is rejected. Use `POST /v1/media` with `multipart/form-data` and the real content type when you need the file to land.

```bash
curl -sS -X POST http://127.0.0.1:4000/v1/media \
  -H "authorization: Bearer $POSTNEWSROOM_API_KEY" \
  -F "file=@./photo.png" \
  -F "alt=The new bag, on the counter"
```
