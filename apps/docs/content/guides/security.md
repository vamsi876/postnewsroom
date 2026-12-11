---
title: Security
description: How tokens, approvals, webhooks, and outbound calls are protected, and which limits are still not enforced.
---

Report a vulnerability through [GitHub Security Advisories](https://github.com/vamsi876/postnewsroom/security/advisories). Do not open a public issue for an unfixed security bug.

## What the server does

API keys and session ids are stored as SHA-256 hashes. Network tokens and webhook secrets are AES-256-GCM. List responses do not include those secrets. A webhook whose secret cannot be decrypted is not delivered.

Cookie writes require `x-csrf-token`, except auth, public approval and media routes, and `/health`. Manager routes (keys, webhooks, members, guardrails, the model, custom agents, connecting an account) require an owner or admin session. An API key cannot call them.

Approving a post requires the `schedule` scope, and a reply requires `reply`, checked before any write. The approval stores the content hash. An edit invalidates it. A client can approve only a shared post whose hash still matches. Owners, admins, and editors decide without a share.

Rate limits are in Redis and shared by every API replica. If Redis is unreachable the API returns 503 instead of skipping the limit. Outbound webhook, model, and provider calls resolve DNS and connect to the pinned address. Private webhook URLs are refused unless `ALLOW_PRIVATE_WEBHOOKS=true`.

Production refuses the public development encryption key and the default database password.

## What is still true, and easy to miss

Quiet hours, `maxPostsPerDay`, and `maxRepliesPerHour` are stored. The publisher does not read them. The model budget is the limit that is enforced.

The demo adapter’s idempotency ledger is in memory. A process restart can forget a practice-account send. Live adapters store the key on the publish target.

Registration tells you when an email is already taken. The public approval link shows the current draft text. It is not frozen at the moment you created the link. The client-member share is the record bound to the hash.

> Security: Treat the API token like a password. The desk shows it once. A key with `schedule` can approve. A key with `publish` can send an approved post.
