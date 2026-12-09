# Self-hosting

```bash
docker compose up
```

Open http://localhost:3000 and choose **Open the demo desk**.

Sign-in after the seed: `ava@northwind.studio` / `pilot-demo`.

That command starts Postgres, Redis, the API (migrates and seeds), the worker, and the web app. The API listens on port 4000. Media is a volume.

The compose file uses a public development encryption key and prints a warning. Before you connect a real Bluesky, Mastodon, X, or LinkedIn account, set `TOKEN_ENCRYPTION_KEY` to 32 bytes of your own (`openssl rand -hex 32`) and keep that key. Losing it makes stored tokens unreadable on purpose.

## Without Docker

Node 22, Postgres 16, Redis 7.

```bash
cp .env.example .env
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

## Real networks

- Bluesky: handle and an app password. Never the main account password.
- Mastodon: instance URL and a token with `write:statuses`.
- X: your app’s API key and secret, plus a user access token and secret. Posting uses OAuth 1.0a against `https://api.x.com/2/tweets`.
- LinkedIn: a member access token. The adapter posts to `https://api.linkedin.com/rest/posts`.

Instagram, Facebook, TikTok, YouTube, Pinterest, Threads, and Google Business can be added as demo wires. Their live adapters are stubs and will say so instead of pretending to post.

## CLI

```bash
POSTNEWSROOM_URL=http://127.0.0.1:4000 POSTNEWSROOM_API_KEY=nr_... pnpm cli brands
```

The binary name is `postnewsroom`.
