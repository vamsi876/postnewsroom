# Networks

Each live adapter calls that network’s official API with credentials from an app you own. PostNewsroom does not ship a shared Meta, Google, TikTok, or Pinterest app. A post is marked published only when the API returns a public link. If a create reached the network and we never stored an id, Retry will not send it again, because these APIs cannot be searched by our idempotency key.

Practice accounts never call the network.

| Network | What you paste | Public file URL |
|---|---|---|
| [Threads](threads.md) | Threads user token | Images only |
| [Instagram](instagram.md) | Page token and business account id | Image or video |
| [Facebook](facebook.md) | Page token | No. The file is uploaded |
| [LinkedIn](linkedin.md) | Member token and author URN | No. The file is uploaded |
| [YouTube](youtube.md) | Token with `youtube.upload` | No. The file is uploaded |
| [TikTok](tiktok.md) | Content Posting token | Photos only. Video is uploaded |
| [Pinterest](pinterest.md) | Token and board id | No. The image is sent as base64 |
| [Google Business](google-business.md) | Token and location path | Photos only |

`APP_URL` must be the public `https` origin of the desk when a network downloads the file. The desk mints a 15-minute link at `/backend/v1/public/media/…`. Localhost is refused before anything is sent.
