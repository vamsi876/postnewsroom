---
title: Self-hosting
description: Production Compose, the demo overlay, GHCR, Render, Railway, and the checklist that matches the current code.
---

One image runs the API, the worker, and the web app. The command decides which. The published image is `ghcr.io/vamsi876/postnewsroom` for `linux/amd64` and `linux/arm64`.

## Production Compose

`POSTGRES_PASSWORD` is required. The database URL is built from it. Ports are bound to `127.0.0.1:3000` (web) and `127.0.0.1:4000` (API). Demo flags are `false`. The encryption key is written into the media volume at `/data/encryption.key` on first boot. Keep that volume. Losing it makes stored tokens unreadable.

```bash
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
export APP_URL=https://desk.example
docker compose up
```

The first person to register is the owner. Registration then closes. Set `ALLOW_REGISTRATION=true` to leave it open, or `ALLOW_REGISTRATION=false` to close it even when the database is empty.

When `NODE_ENV=production`, the process refuses a `DATABASE_URL` that contains `postnewsroom:postnewsroom@` unless `ALLOW_DEFAULT_DB_PASSWORD=true`. It also refuses the public 64-character `a` encryption key from `.env.example`.

## Demo overlay

The overlay file turns on demo accounts, demo sign-in, the seed, open registration, and the default database password. Use it when you want the seeded desk, not when you are exposing a host.

```bash
POSTGRES_PASSWORD=postnewsroom docker compose -f docker-compose.yml -f docker-compose.demo.yml up
```

Open http://localhost:3000 and choose **Open the demo desk**, or sign in as `ava@northwind.studio` / `pilot-demo`.

## Render and Railway

Render’s `render.yaml` creates Postgres, Redis, the API, the worker, and the web app. After the first deploy, set `APP_URL` on the API and the web service to the web service’s public `https` address, and set `TRUST_PROXY=true` because Render’s proxy is in front.

Railway is three services from the same Dockerfile, plus Postgres and Redis you add in the project.

| Service | Start command |
|---|---|
| API | `sh -c "pnpm --filter @postnewsroom/db exec prisma migrate deploy && pnpm --filter @postnewsroom/api start"` |
| Worker | `pnpm --filter @postnewsroom/worker start` |
| Web | `pnpm --filter @postnewsroom/web start` |

Give the API and the worker `DATABASE_URL`, `REDIS_URL`, and the same `TOKEN_ENCRYPTION_KEY` (`openssl rand -hex 32`). Give the web service `API_INTERNAL_URL` pointing at the API. Leave the demo flags unset. The longer notes are in `docs/DEPLOY.md`.

## Environment

| Variable | Who reads it | What to set |
|---|---|---|
| `NODE_ENV` | API | `production` away from your laptop. That turns on the secret checks. |
| `APP_URL` | API, media grants | Public `https` origin when a network downloads a file. |
| `PORT` or `API_PORT` | API | Default 4000. |
| `API_INTERNAL_URL` | Web | Where the desk proxies API calls. Compose uses `http://api:4000`. |
| `DATABASE_URL` | API, worker | Postgres. Production refuses the default password. |
| `REDIS_URL` | API and worker | Rate limits and the queue. The API returns 503 if this is down. |
| `TOKEN_ENCRYPTION_KEY` | API, worker | 32 bytes as 64 hex characters. Same value on every process. |
| `DATA_DIR` | API | Media files. Compose uses `/data`. |
| `ALLOW_DEMO_LOGIN` | API | Must be `true` for **Open the demo desk**. Default in Compose is `false`. |
| `ALLOW_DEMO_ACCOUNTS` | API | `false` turns practice accounts off. |
| `ALLOW_REGISTRATION` | API | `true` stays open. `false` stays closed. Unset means open only while there are zero users. |
| `SEED_DEMO` | Compose shell | `true` runs the seed after migrate. `pnpm db:seed` always seeds and does not read this. |
| `TRUST_PROXY` | API | `true` only behind your proxy, so the client IP is the last `X-Forwarded-For` hop. |
| `ALLOW_PRIVATE_WEBHOOKS` | API | Allow private webhook URLs. Leave unset on a public host. |
| `ALLOW_PRIVATE_LLM` | API | Allow a non-loopback private model URL. Loopback is already allowed. |
| `ALLOW_PRIVATE_PROVIDERS` | API | Allow private network API hosts. |
| `ALLOW_DEFAULT_DB_PASSWORD` | API | Allow the `postnewsroom:postnewsroom` URL in production. The demo overlay sets it. |
| `POSTNEWSROOM_URL`, `POSTNEWSROOM_API_KEY` | CLI only | Not read by the API. |

## Checklist before you expose it

Put TLS in front of the web app and set `APP_URL` to that `https` origin. Keep Postgres and Redis off the public internet. Set a password that is not `postnewsroom`, and a fresh encryption key, and store the key with the media volume. Leave demo login, demo accounts, and `SEED_DEMO` off. Leave registration closed after the owner exists. Set `TRUST_PROXY=true` only when the proxy in front is yours. More than one API process is fine for rate limits, because the counters live in Redis. Quiet hours and the daily post and reply caps are still stored and not enforced by the publisher. The model budget is enforced and serialized with an advisory lock.
