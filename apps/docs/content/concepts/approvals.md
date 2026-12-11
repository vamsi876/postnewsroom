---
title: Approvals
description: Approval is bound to the exact draft hash. Clients can approve only a post that was shared with them.
---

Submit writes an approval row for the current hash. `POST /v1/approvals/:id` takes `{ "decision": "approve" }` or `{ "decision": "reject" }`. On approve of a post, send `scheduledAt` or rely on the time already stored on the post. Changing the time does not change the approved text. A second decision on the same row returns 409.

The API key needs `schedule` to approve a post and `reply` to approve a reply. Those scopes are checked before any write. Editors, owners, and admins can decide without a share. A client cannot.

## Client shares

`POST /v1/posts/:id/link` creates a 14-day link. The body is `{ "label": "optional", "email": "optional" }`. When `email` is set, it must already be a client member of the workspace, or the call returns 400. The share is stored against the current content hash.

A client member sees only shared posts in the approval list. Deciding one requires a share that has not expired and whose hash still matches. Otherwise the response is 403, “This draft was not shared with you…”, or 409 `STALE_APPROVAL`, “This draft changed after it was shared…”.

The public link at `GET /v1/public/approvals/:token` acts as a client. It uses the `scheduledAt` already on the post. The page shows the current text. It is not a frozen copy from the moment you created the link. The client-member share is the one bound to the hash.

## What an edit does

Any edit that changes the hash invalidates the pending approval and can emit `approval.invalidated`. Approve the new text. Do not assume the old approval still applies.
