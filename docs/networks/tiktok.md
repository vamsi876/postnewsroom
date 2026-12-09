# TikTok

Uses the Content Posting API at `https://open.tiktokapis.com/v2`.

## Your app

1. Create a TikTok developer app and add the Content Posting API.
2. Direct public posts need `video.publish` and TikTok’s audit. Before that audit, posts are limited to the account that owns the app, and privacy often has to be `SELF_ONLY`.
3. Photo posts use `PULL_FROM_URL`. TikTok’s servers download the image.

## In the desk

Paste the access token. Leave privacy blank for `PUBLIC_TO_EVERYONE`, or type `SELF_ONLY` until the app is audited.

A video is initialized with `FILE_UPLOAD`, then the bytes are PUT to the upload URL with a `Content-Range`. The publish id is saved. The desk marks it live only when status fetch returns `PUBLISH_COMPLETE` and a public post id. The link is `https://www.tiktok.com/@{username}/video/{id}`. If TikTok is still processing, the post is not marked published. Retry checks that same publish id. It does not upload again.

A photo needs a public https `APP_URL`. The adapter asks TikTok to pull that short-lived link.
