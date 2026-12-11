---
title: Agents
description: The desk agents, the mascot for each one, and the ceiling that stops a run from publishing on its own.
---

Agents file work into the same queue a person uses. A run cannot exceed its ceiling, and it cannot use a scope the caller does not hold. `POST /v1/agents/:key/run` requires the `read` scope. The body can include `brandId`, `idea`, `goal`, and `payload`. If you omit `payload` and send `idea` or `goal`, those strings are copied into the payload.

![Scoop](/brand/mascots/scoop.svg)

## Roster

| Key | Name | Mascot | Status | Ceiling | What you press |
|---|---|---|---|---|---|
| `coordinator` | Editor | Scoop | Ready | Approve to publish | Assign the week |
| `planner` | Planner | Slate | Ready | Autonomous | Plan the week |
| `creator` | Writer | Quill | Ready | Autonomous | Write a draft |
| `brand_voice` | Copy desk | Quill | Ready | Autonomous | Learn the voice |
| `trend_scout` | Trend Scout | Scout | Preview | Approve to publish | Suggest timely posts |
| `competitor_watch` | Competitor Watch | Scout | Stub | Suggest | Watch competitors |
| `publisher` | Slot | Scoop | Ready | Autonomous | Publish approved posts |
| `inbox` | Inbox | Echo | Ready | Autonomous | Draft replies |
| `insights` | Insights | Ledger | Ready | Autonomous | Summarize results |
| `connection_health` | Wire | Beacon | Ready | Autonomous | Check connections |

Autonomy is `suggest`, `approve_to_publish`, or `autonomous`. The ceiling wins. Trend Scout cannot be set fully autonomous. Competitor Watch is a stub: it does not invent competitor numbers.

Custom agents are `POST /v1/agents/custom` from an owner or admin session. Their ceiling is approve-to-publish. The response is 201.

`GET /v1/agent-runs` returns at most 40 runs and does not include steps. `GET /v1/agent-runs/:id` returns one run with its steps.
