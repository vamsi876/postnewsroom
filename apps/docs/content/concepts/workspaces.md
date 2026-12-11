---
title: Workspaces
description: Who belongs to a desk, what each role can do, and how registration closes.
---

A workspace is one desk: brands, accounts, posts, members, keys, and the audit log. The first person to register becomes the owner of a new workspace. After that, registration closes unless `ALLOW_REGISTRATION=true`. Set `ALLOW_REGISTRATION=false` to refuse registration even when the database is empty.

## Roles

| Role | What they can do |
|---|---|
| Owner, Admin | Everything, including keys, webhooks, members, guardrails, and the model. |
| Editor | Read, draft, schedule, and reply. They cannot mint keys or change the model. |
| Analyst, Viewer | Read. |
| Client | Read, and approve a post that was shared with them. They cannot approve an arbitrary draft. |

Session calls send `x-workspace-id` when the person belongs to more than one workspace. The default is the oldest membership. An API key is bound to the workspace it was created in and ignores that header.

## Who can change settings

Creating keys, webhooks, members, guardrails, the model, and custom agents requires an owner or admin **session**, plus the `x-csrf-token` header on writes. An API key is rejected on those routes even if its scopes look broad. Connecting an account is the same: `POST /v1/accounts` checks the draft scope and then requires a manager session.
