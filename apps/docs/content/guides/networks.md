---
title: Networks
description: Credential fields and media rules for every live adapter in 0.2.
---

Every network below has `adapter: "ready"`. You paste credentials into the account form or `POST /v1/accounts`. Practice accounts, when `ALLOW_DEMO_ACCOUNTS` is not `false`, publish inside this server and never call the network.

Several adapters download the file from your desk. Those sends require `APP_URL` to be a public `https` origin. The desk mints a link that lasts 15 minutes. Localhost is refused before the request goes out. Facebook, LinkedIn, YouTube, and Pinterest upload the bytes instead, so they do not need that public URL for the file itself.

## Credential fields

| Network | Limit | Auth | Fields you send | Media |
|---|---|---|---|---|
| Bluesky | 300 graphemes | App password | `identifier`, `appPassword`, optional `service` | Image and video |
| Mastodon | 500 | Token | `instanceUrl`, `accessToken` | Image and video |
| X | 280 | OAuth 1.0a | `apiKey`, `apiSecret`, `accessToken`, `accessSecret` | Text only. Images are not uploaded |
| LinkedIn | 3000 | OAuth token | `accessToken`, `authorUrn` | Text, images, or one video. Permalink `https://www.linkedin.com/feed/update/{urn}/` |
| Threads | 500 | Access token | `accessToken` | Text, or an image on a public `https` URL. Video is refused. No idempotency key |
| Instagram | 2200 | Page token | `accessToken`, `igUserId` | Image or video required. Text-only is refused. Meta downloads a public URL that must stay up for 15 minutes. Container, then `media_publish`. A retry does not re-upload |
| Facebook Pages | 5000 | Page token | `pageAccessToken`, optional `pageId` | Text goes to `/{page-id}/feed`. Photo and video are uploaded as a file, not a URL. The permalink is `permalink_url` |
| YouTube | 5000 | Access token | `accessToken`, optional `format` | Resumable MP4. Title is the first line, cut at 100 characters. Privacy is public. Shorts when `format` is `shorts` or the body contains `#Shorts`. Live only when `videos.list` reports `privacyStatus=public`. Refresh tokens are not rotated |
| TikTok | 2200 | Access token | `accessToken`, `privacyLevel` (`PUBLIC_TO_EVERYONE` or `SELF_ONLY` before audit) | Video is a file upload, then status `PUBLISH_COMPLETE`. A photo uses `PULL_FROM_URL` and needs a public `https` `APP_URL`. A retry checks the same publish id |
| Pinterest | 500 | Access token | `accessToken`, `boardId` | JPEG or PNG, sent as base64. Video is refused. Link `https://www.pinterest.com/pin/{id}/` |
| Google Business | 1500 | Access token | `accessToken`, `location` (`accounts/…/locations/…`) | A standard local post. The summary is cut at 1500 characters. Photo and video use `sourceUrl` and need a public `https` `APP_URL`. The post is live only when the response includes `searchUrl` |

## X, Pinterest, Threads, Instagram

X accepts the text and does not upload images in this edition. Pinterest accepts JPEG and PNG and refuses video. Threads accepts text and one image and refuses video. Instagram refuses a text-only post: attach an image or a video. Business or creator accounts only, and the token is a Facebook Page token plus the Instagram user id.

## After you connect

Run **Check connections** or `POST /v1/accounts/health`. An account that moves to `EXPIRING` or `EXPIRED` emits `connection.expiring`. See [webhooks](/guides/webhooks).
