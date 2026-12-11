---
title: Contributing
description: How to run the checks, regenerate the OpenAPI document, and preview the docs.
---

The license is AGPL-3.0. Read `CONTRIBUTING.md` and `CODE_OF_CONDUCT.md` in the repo root before you open a pull request.

## Checks

```bash
pnpm install
pnpm db:generate
pnpm lint
pnpm typecheck
pnpm test
pnpm --filter @postnewsroom/docs openapi:check
pnpm --filter @postnewsroom/docs build
```

`pnpm test` needs Postgres and Redis. The test database is migrated by the Vitest setup. `openapi:check` imports the API route table, so it needs `DATABASE_URL` and `TOKEN_ENCRYPTION_KEY` in the environment (the check sets local defaults if they are missing) and a generated Prisma client.

## When you change a route

Add the route in `apps/api/src/app.ts` and the matching operation in `apps/api/src/openapi.ts`. Then:

```bash
pnpm --filter @postnewsroom/docs openapi:generate
```

Commit `apps/docs/openapi/openapi.json`. CI fails if the committed file differs from the generator, or if the generator’s paths differ from `app.ts`.

## Docs site

```bash
pnpm docs
```

That serves the docs on http://localhost:3001. Guide pages are Markdown files in `apps/docs/content`. The nav in `apps/docs/src/lib/nav.ts` must mention every page. `pnpm --filter @postnewsroom/docs build` writes a static export to `apps/docs/out`.

User-facing copy that names the product should read the display name from `packages/shared/src/product.ts`. Version bumps go through changesets (`pnpm changeset`).
