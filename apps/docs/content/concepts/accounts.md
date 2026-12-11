---
title: Accounts
description: Practice accounts versus live credentials, and what each network adapter accepts.
---

An account is one destination on one network, attached to a brand. All eleven networks have an official adapter in 0.2. None of them are stubs. The credential fields differ, and a few adapters refuse some media. The [networks guide](/guides/networks) lists each one.

## Practice accounts

When `ALLOW_DEMO_ACCOUNTS` is not `false`, you can add a practice account. It is marked demo. Publishing it writes a `demo.social` link inside this server and does not call the network. The demo Compose overlay turns this on and seeds `acc_bsky`, `acc_masto`, `acc_x`, `acc_li`, and `acc_ig` on `br_coffee`. Production Compose sets `ALLOW_DEMO_ACCOUNTS=false`, so those accounts are not created and a live connect is what you get.

## Live accounts

`POST /v1/accounts` stores the credentials you send and returns 201. It requires the `draft` scope and an owner or admin session. Tokens are encrypted at rest with AES-256-GCM. List responses do not include the secret.

`POST /v1/accounts/health` rechecks tokens. A change to `EXPIRING` or `EXPIRED` enqueues the `connection.expiring` webhook. A change to `DISCONNECTED` notifies admins and does not enqueue that event.

## What you still type yourself

The desk does not run an OAuth redirect for you. You paste the token, app password, or user keys the network gave you. See [networks](/guides/networks) for the field names.
