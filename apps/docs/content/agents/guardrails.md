---
title: Guardrails
description: Which limits the publisher enforces, and which fields are stored but not read.
---

Guardrails live on the workspace. `GET /v1/guardrails` and `PUT /v1/guardrails` require an owner or admin session. The desk **Save** button sends only `bannedTopics`. A PUT that omits the other fields replaces them with the defaults: `bannedTopics` empty, `maxPostsPerDay` 12, `maxRepliesPerHour` 20, `dailyBudgetCents` 500, quiet hours 21:00–07:00.

## What is enforced

Banned phrases are checked before a send. The model budget is enforced. `chargeModel` locks the workspace row with `pg_advisory_xact_lock` inside a transaction, then adds the cost. Over budget throws `BUDGET` and HTTP 402. A paid call is recorded as 2 cents. The demo model and Ollama are recorded as 0.

## What is stored and not read

`maxPostsPerDay`, `maxRepliesPerHour`, and quiet hours are saved. The publisher does not read them. `isQuietHour` exists for tests. Do not treat a quiet-hours setting as a guarantee that nothing sends overnight.

> Warning: A partial PUT from the desk resets the numeric caps and the quiet window to the defaults above, because those fields were omitted.
