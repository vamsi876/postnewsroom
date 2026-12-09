# Threads

Uses the official Threads API at `https://graph.threads.net/v1.0`.

## Your app

1. Create a Meta app and add the Threads use case.
2. Ask for `threads_basic` and `threads_content_publish`.
3. Until Meta approves the app, only people you add as testers can connect.
4. Generate a long-lived Threads user token for that tester.

## In the desk

Accounts → Threads → paste the access token → Connect. Beacon calls `GET /me`. The user id is saved.

A text post creates a container, publishes it, then reads `permalink`. An image is the same flow with `media_type=IMAGE`. Threads downloads the image, so `APP_URL` must be public https. Video is refused with a sentence. Nothing is marked published without an `https://` permalink.

There is no idempotency key. If the request reached Threads and we never stored the media id, the target stops in needs-attention instead of posting twice.
