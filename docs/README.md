# Docs

The developer site is the guide a new person should follow. It is generated in `apps/docs` and published at [vamsi876.github.io/postnewsroom](https://vamsi876.github.io/postnewsroom/). Run it locally with `pnpm docs` (http://localhost:3001). The API reference on that site is produced from the OpenAPI document, and CI rejects a spec that has drifted from the route table.

The notes in this folder are the maintainer copies: deploy, network setup, and architecture.

| | |
|---|---|
| [Self-hosting](SELF_HOSTING.md) | Docker Compose, local dev, real network credentials |
| [Networks](networks/README.md) | Official API setup for each live network |
| [Architecture](ARCHITECTURE.md) | Processes, the publish rule, governance |
| [Agents](AGENTS.md) | The desk, autonomy, and bring-your-own model |
| [MCP](MCP.md) | Cursor, Claude, and any other MCP client |
| [Research](RESEARCH.md) | Why the product is shaped this way |
| [Roadmap](ROADMAP.md) | What ships now, what is honestly stubbed |
| [Releasing](RELEASING.md) | Changesets and version numbers |

The HTTP contract is the OpenAPI document at `/openapi.json` on a running API, with a short index at `/docs`.
