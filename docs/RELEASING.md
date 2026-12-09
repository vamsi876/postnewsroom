# Releasing

PostNewsroom uses [Changesets](https://github.com/changesets/changesets) and semantic versions.

1. Add a changeset with the packages you touched: `@postnewsroom/api`, `@postnewsroom/web`, `@postnewsroom/server`, `@postnewsroom/db`, `@postnewsroom/shared`, `@postnewsroom/cli`, `@postnewsroom/worker`.
2. `pnpm changeset` writes `.changeset/*.md`. Commit it with the change.
3. On `main`, `pnpm changeset version` bumps `package.json` files and writes `CHANGELOG.md`.
4. Tag `vX.Y.Z` and publish the GitHub release. Docker images are built from that tag. There is no npm publish in v0.1: this is a self-hosted app, not a library.

v0.2.0 adds the remaining network adapters and the hosted install path. Patch releases fix publishing or auth. Minor releases add a network or an agent without breaking the API. Major releases may change scopes or the content hash.
