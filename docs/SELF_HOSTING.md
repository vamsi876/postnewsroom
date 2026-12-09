# Self-hosting

```bash
docker compose up
```

Open http://localhost:3000 and choose **Open the demo desk**.

Sign-in after the seed: `ava@northwind.studio` / `pilot-demo`.

That command starts Postgres, Redis, the API (migrates, and seeds when `SEED_DEMO=true`), the worker, and the web app. The web app is published on `127.0.0.1:3000` and the API on `127.0.0.1:4000`. Media and the generated encryption key live on the `media` volume. Compose sets `ALLOW_DEFAULT_DB_PASSWORD=true` because the image runs with `NODE_ENV=production` and the local database password is `postnewsroom`. A public install must set its own `DATABASE_URL` and leave that flag unset. The API refuses to boot otherwise.

Compose does not ship a public encryption key. The API container writes `TOKEN_ENCRYPTION_KEY` to `/data/encryption.key` on first boot and the worker reads the same file. To use your own, set `TOKEN_ENCRYPTION_KEY` (`openssl rand -hex 32`) before the first boot and keep it. Losing it makes stored tokens unreadable on purpose.

The seeded desk (`ava@northwind.studio` / `pilot-demo`) exists only because Compose sets `SEED_DEMO` and `ALLOW_DEMO_LOGIN`. Set both to `false` before this process is reachable from anywhere but your own machine. A restart no longer resets that password, the model provider, or post status.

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
- LinkedIn: a member access token with `w_member_social`. Text, images, and one video go to `https://api.linkedin.com/rest/posts`.
- Threads, Instagram, Facebook, YouTube, TikTok, Pinterest, and Google Business use tokens from an app you own. Setup for each one is in [docs/networks](networks/).

Practice accounts still exist for every network. They never call the network. A live account is marked published only after the adapter stores a public link.

## CLI

```bash
POSTNEWSROOM_URL=http://127.0.0.1:4000 POSTNEWSROOM_API_KEY=nr_... pnpm cli brands
```

The binary name is `postnewsroom`.
