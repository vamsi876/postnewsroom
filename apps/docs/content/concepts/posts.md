---
title: Posts
description: Draft, submit, approve, schedule, and the clientKey that keeps a retry from cloning the draft.
---

A post starts as `DRAFT`. Submit moves it to `PENDING_APPROVAL` and stores a hash of the body, variants, media, and accounts. Approve with a time moves it to `SCHEDULED`. The worker publishes it. The status becomes `PUBLISHED` only when every target has a public permalink, or `PARTIAL` when some do and some do not. A failure that needs a person is `NEEDS_ATTENTION`.

## Create

`POST /v1/posts` requires `brandId` and `body`, and the `draft` scope. Optional fields:

| Field | What it does |
|---|---|
| `title` | Stored on the post. YouTube uses the first line, cut at 100 characters, as the video title. |
| `accountIds` | Destinations on this brand. Omit them and the draft has nowhere to go until you add some. |
| `variants` | Per-network body overrides. Unknown provider ids are dropped. |
| `mediaIds` | Files already uploaded to this workspace. |
| `scheduledAt` | ISO time. Approving a post with no time, and no time on the approval, is rejected. |
| `clientKey` | Your idempotency key. Unique per brand. A repeat returns the existing post. |

There is no `Idempotency-Key` header on the REST API. `clientKey` is the field.

`PATCH /v1/posts/:id` changes a draft. If the content hash changes after approval, that approval is invalidated.

## Lists

`GET /v1/posts` returns at most 200 posts. There is no cursor. Filter in the client if you need a slice, or read one post with `GET /v1/posts/:id`.
