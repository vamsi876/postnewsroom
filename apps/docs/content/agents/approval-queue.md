---
title: Approval queue
description: How a run lands in Approvals, and how a client is allowed to decide.
---

A run that creates a draft does not publish it. Submit puts the current hash in the queue. Owners, admins, and editors decide there. The public link and a client member can decide only a post that was shared, and only while the hash still matches. See [approvals](/concepts/approvals).

`GET /v1/approvals` returns at most 100 rows. Filter with `status=PENDING` when you only want the open queue.

The publisher agent sends posts that are already approved and due. It does not approve them. Inbox drafts a reply into the same queue and sends only when the reply is approved or a policy you set allows it.
