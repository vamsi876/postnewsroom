---
title: Webhooks
description: The six events, the HMAC header, and how delivery retries without calling a private address.
---

Create an endpoint with `POST /v1/webhooks` from an owner or admin session. The response is 201 and includes the signing secret once. Later reads do not return it. If the stored secret cannot be decrypted, delivery fails closed.

## Events

| Event | When it is enqueued |
|---|---|
| `post.published` | A target stored a permalink. |
| `post.needs_attention` | A target failed in a way that needs a person. |
| `approval.requested` | A draft or reply entered the queue. |
| `approval.invalidated` | An edit changed the hash under a pending approval. |
| `inbox.reply_drafted` | A reply draft was saved. |
| `connection.expiring` | A health check **changed** the account to `EXPIRING` or `EXPIRED`. |

A change to `DISCONNECTED` notifies admins in the desk and does not enqueue `connection.expiring`.

## Signature

The header is `x-hub-signature-256: sha256=<hex>`. The hex is HMAC-SHA256 of the raw body, using the endpoint secret. Also read `x-event-name` and `x-event-id`. Compare the digest in constant time against the raw bytes you received, not against a re-serialized object.

```js
import { createHmac, timingSafeEqual } from "node:crypto";

function verify(secret, rawBody, header) {
  const expected = Buffer.from("sha256=" + createHmac("sha256", secret).update(rawBody).digest("hex"));
  const got = Buffer.from(header);
  return expected.length === got.length && timingSafeEqual(expected, got);
}
```

## Delivery

`POST /v1/webhooks/deliver` asks the worker to send pending events. A claim moves `PENDING` to `SENDING`. Up to 4 attempts are made. A row stuck in `SENDING` for 2 minutes returns to `PENDING`. The HTTP timeout is 10 seconds.

Outbound calls resolve DNS and pin the connection to that address, so a rebinding answer cannot redirect the request. Private and loopback addresses are refused, and the URL must be `https`, unless `ALLOW_PRIVATE_WEBHOOKS=true` or `NODE_ENV=test`.
