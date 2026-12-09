# Self-hosting

```bash
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
docker compose up
```

Open http://localhost:3000 and register. That first account is the owner. Registration then closes. Demo sign-in is off.

`docker compose up` starts Postgres, Redis, the API, the worker, and the web app. The web app is published on `127.0.0.1:3000` and the API on `127.0.0.1:4000`. Media and the generated encryption key live on the `media` volume.

The local demo is a second compose file. It turns on the seed, demo sign-in, and the known database password:

```bash
POSTGRES_PASSWORD=postnewsroom docker compose -f docker-compose.yml -f docker-compose.demo.yml up
```

A public install must not use that overlay. The API refuses `postnewsroom:postnewsroom` unless `ALLOW_DEFAULT_DB_PASSWORD=true`. Images and hosted buttons are in [DEPLOY.md](DEPLOY.md).

Compose does not ship a public encryption key. The API container writes `TOKEN_ENCRYPTION_KEY` to `/data/encryption.key` on first boot and the worker reads the same file. To use your own, set `TOKEN_ENCRYPTION_KEY` (`openssl rand -hex 32`) before the first boot and keep it. Losing it makes stored tokens unreadable on purpose.

The seeded desk is `ava@northwind.studio` / `pilot-demo`, and only when the demo overlay sets `SEED_DEMO` and `ALLOW_DEMO_LOGIN`. Leave those flags off on any other install. A restart no longer resets that password, the model provider, or post status.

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
