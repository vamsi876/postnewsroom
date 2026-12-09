# Contributing

PostNewsroom is AGPL-3.0. By sending a change you agree that your contribution is under that license.

## Good first changes

- A plain-language error for a network response we currently call `REJECTED`.
- A live adapter behind the existing `ProviderAdapter` interface (start with a test double, then the real HTTP calls).
- An empty state on a desk page.
- A doc correction when a Metricool page has moved.

Open an issue before a large provider or a new agent. The publishing rule is not optional: a post is live only with a public link, and a retry must not create a second copy.

## Setup

See [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md). `pnpm test` expects Postgres at `postgresql://postnewsroom:postnewsroom@127.0.0.1:5432/postnewsroom_test` and Redis on 6379. CI runs the same commands.

## Style

The bar is the same one used by projects such as Cal.com, Supabase, and Postiz.

- TypeScript is strict. Do not add `any`.
- Every HTTP and MCP input is parsed with Zod in `apps/api/src/schemas.ts`. Do not trust `req.json()` past that boundary.
- Every route calls `gate` (a scope) or `gateSettings` (owner or admin). Public routes are the health check, OpenAPI, auth, and the client approval link.
- Domain errors use `DomainError` with a stable `code`. Do not throw raw strings from a route.
- The product name lives in `packages/shared/src/product.ts`.
- No new dependency without a reason. Do not commit secrets. Compose generates an encryption key on first boot. The development key in `.env.example` is public and the API refuses to boot in production with it.

## Changesets

User-facing changes need a changeset. See [docs/RELEASING.md](docs/RELEASING.md).

```bash
pnpm changeset
```
