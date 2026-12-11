---
title: Quickstart
description: Run the demo desk and schedule a post in about five minutes, with Docker or with pnpm.
---

The path that needs no network credentials is the demo overlay. It turns on practice accounts, demo sign-in, and the seeded Northwind Coffee desk. The default Compose file does none of that.

## Docker

You need Docker and a free port on `127.0.0.1:3000` and `127.0.0.1:4000`.

```bash
POSTGRES_PASSWORD=postnewsroom docker compose -f docker-compose.yml -f docker-compose.demo.yml up
```

Open http://localhost:3000 and choose **Open the demo desk**. You can also sign in as `ava@northwind.studio` with password `pilot-demo`. That password works only while the demo flags are on.

> Warning: The production command is `docker compose up` with your own `POSTGRES_PASSWORD`. Demo sign-in is off, there is no seeded desk, and the first person who registers becomes the owner. Registration then closes.

## Schedule the first post

1. Open **Write**.
2. Pick the Bluesky practice account on Northwind Coffee. The body can be a sentence. The publish time is already filled from the brand’s best hours (9 and 15).
3. Choose **Submit for approval**.
4. Open **Approvals** and choose **Approve**.

The post moves to **Scheduled**. The calendar shows it at that time. The publisher sends it when the time arrives. A practice account stores a `demo.social` link and does not call Bluesky.

## pnpm, without Docker

You need Node 22, pnpm 9.15.9, Postgres 16, and Redis 7. Redis is required for the API, not only the worker: sign-in and the authenticated routes fail closed when the rate limiter cannot reach it.

```bash
cp .env.example .env
```

In `.env`, set both demo flags so the seeded desk and the demo button exist:

```bash
ALLOW_DEMO_LOGIN=true
ALLOW_DEMO_ACCOUNTS=true
```

`NODE_ENV=development` accepts the public encryption key and the local database password in `.env.example`. Then:

```bash
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

`pnpm db:seed` always seeds, including the demo users. The Compose file seeds only when `SEED_DEMO=true`. Open http://localhost:3000 and use **Open the demo desk**, then follow the same Write and Approvals steps.

## The same post over HTTP

In the desk, open **Settings** and **API keys**. The checkboxes start as `read` and `draft`. Tick `schedule` as well, or the approve call is rejected. Name it anything. The token is shown once and starts with `nr_`.

The seeded brand is `br_coffee`. The Bluesky practice account is `acc_bsky`.

```bash
export POSTNEWSROOM_API_KEY=nr_...
curl -sS http://127.0.0.1:4000/v1/posts \
  -H "authorization: Bearer $POSTNEWSROOM_API_KEY" \
  -H "content-type: application/json" \
  -d '{"brandId":"br_coffee","body":"First pour of the day.","accountIds":["acc_bsky"],"scheduledAt":"2026-12-12T15:00:00.000Z","clientKey":"quickstart-1"}'
```

Copy the post id from the response, then submit and approve:

```bash
curl -sS -X POST http://127.0.0.1:4000/v1/posts/POST_ID/submit \
  -H "authorization: Bearer $POSTNEWSROOM_API_KEY" \
  -H "content-type: application/json" \
  -d '{}'
curl -sS -X POST http://127.0.0.1:4000/v1/approvals/APPROVAL_ID \
  -H "authorization: Bearer $POSTNEWSROOM_API_KEY" \
  -H "content-type: application/json" \
  -d '{"decision":"approve"}'
```

Send `clientKey` when a retry must not create a second draft. The same key on the same brand returns the existing post.

> Note: `pnpm cli posts:create` sends the brand, the body, and an optional title. It does not set accounts, a time, or `clientKey`. Use the HTTP call above when those fields matter.
