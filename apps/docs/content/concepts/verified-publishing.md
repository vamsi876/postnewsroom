---
title: Verified publishing
description: Published means a public permalink was stored. A 200 from the network is not enough.
---

The publisher sends a scheduled post when its time arrives. For each target it stores the provider id and, when the network gives one, a permalink. `get_post_status` and the post payload include that permalink only when the target is `PUBLISHED`.

## What “live” means

| Network result | Status you should trust |
|---|---|
| Permalink stored | Published |
| Some targets have a permalink and some failed | Partial |
| The send failed before a permalink | Needs attention, still scheduled, or failed on that target |
| Practice account | Published with a `demo.social` link. The network was not called |

A timeout after the network accepted the post is the dangerous case. Each adapter stores an idempotency key on the target. Bluesky can look the post up by `rkey`. Mastodon sends `Idempotency-Key` but cannot search by our key. X and LinkedIn cannot be looked up by our key. Threads, Instagram, Facebook, YouTube, TikTok, Pinterest, and Google Business stop the retry when the create already reached the network and no id was stored. That avoids a second copy. It can leave you without a permalink until you check the network.

## Public media

Networks that download the file need a public `https` `APP_URL`. The desk mints a 15-minute link at `{APP_URL}/backend/v1/public/media/{token}`. The API route is `GET /v1/public/media/:token`. Localhost is refused before the send. Threads images, Instagram, TikTok photos, and Google Business media use this. Facebook, LinkedIn, YouTube, and Pinterest upload bytes instead.
