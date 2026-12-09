# Deploy

The image is `ghcr.io/vamsi876/postnewsroom`. CI publishes `linux/amd64` and `linux/arm64` on `main` and on version tags. The same image runs the API, the worker, and the web app. The command decides which one.

Demo sign-in, demo accounts, and the seed are off unless you set the flags. Registration is open only while the database has no accounts, unless `ALLOW_REGISTRATION=true`.

Set `POSTGRES_PASSWORD` to something that is not `postnewsroom`. Production refuses that password unless `ALLOW_DEFAULT_DB_PASSWORD=true`.

## Docker Compose

```bash
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
export APP_URL=https://desk.example
docker compose up
```

The first person to open Register becomes the owner. Registration then closes.

Local demo, with the seeded desk and demo sign-in:

```bash
POSTGRES_PASSWORD=postnewsroom docker compose -f docker-compose.yml -f docker-compose.demo.yml up
```

Open http://localhost:3000 and choose **Open the demo desk**.

## Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/vamsi876/postnewsroom)

`render.yaml` creates Postgres, Redis, the API, the worker, and the web app. After the first deploy, set `APP_URL` on the API and the web service to the web service’s public `https` address, and set `TRUST_PROXY=true` only because Render’s proxy is in front.

## Railway

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/github?repo=vamsi876/postnewsroom)

Add Postgres and Redis in the project, then three services from this Dockerfile:

| Service | Start command |
|---|---|
| API | `sh -c "pnpm --filter @postnewsroom/db exec prisma migrate deploy && pnpm --filter @postnewsroom/api start"` |
| Worker | `pnpm --filter @postnewsroom/worker start` |
| Web | `pnpm --filter @postnewsroom/web start` |

Give the API and the worker `DATABASE_URL`, `REDIS_URL`, and the same `TOKEN_ENCRYPTION_KEY` (`openssl rand -hex 32`). Give the web service `API_INTERNAL_URL` pointing at the API. Leave the demo flags unset.
