# Changelog

## 0.2.0

- Redis rate limits, pinned outbound connections, an atomic model budget, and client approvals that only cover a post shared at the current hash.
- Live adapters for Threads, Instagram business accounts, Facebook Pages, LinkedIn images and video, YouTube and Shorts, TikTok, Pinterest images, and Google Business Profile. Each one uses your own app credentials. A post is published only when a public link comes back.
- Multi-arch images on GHCR, a Render blueprint, and a Railway start path.
- Demo sign-in, demo accounts, and the seed are off unless you turn them on. Registration closes after the first account unless `ALLOW_REGISTRATION=true`. Production refuses the default database password.

## 0.1.0

First public cut: the desk, approvals bound to the draft hash, Bluesky, Mastodon, X, and LinkedIn text, MCP, and Docker Compose.
