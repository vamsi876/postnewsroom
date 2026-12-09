# PostNewsroom v0.1 review

Review of the 0.1 tree as a principal engineer and security pass, followed by the fixes in this branch. Counts below are distinct findings, not every line touched.

## Counts

| Severity | Found | Fixed here | Deferred |
|---|---:|---:|---:|
| Critical | 4 | 4 | 0 |
| High | 8 | 8 | 0 |
| Medium | 9 | 5 | 4 |
| Low | 4 | 1 | 3 |

`pnpm lint`, `pnpm typecheck`, `pnpm test` (33 tests), `pnpm audit` (no known vulnerabilities), and `pnpm --filter @postnewsroom/web build` were run after the changes.

## Critical

1. **An approved draft could be edited and still go out.** `publishTarget` never checked that an `APPROVED` row matched the current content hash. `updatePost` invalidated only `PENDING` approvals, and a scheduled post with no network id could still be edited. The worker would send the new text under the old approval.
   **Fixed.** Publish refuses to call the network without an approval for the current hash. Editing the text invalidates pending and approved rows and returns the post to draft inside a row lock. `decideApproval` re-reads the hash under `FOR UPDATE` and only flips `PENDING` when the hash still matches.

2. **A read-only API key could decide approvals.** `POST /v1/approvals/:id` gated on `read`. For API keys, `decideApproval` skipped the role check and marked the row approved before it checked `schedule`. A reader could consume the approval; someone with `schedule` could then publish it.
   **Fixed.** API keys need `schedule` to decide a post and `reply` to decide a reply. The check happens before any write. Users still follow `canDecideApproval`.

3. **Tenant boundary holes.** The publisher agent called `publishDue()` with no workspace filter, so one workspace's publish scope drained every workspace's queue. `brandContext` and `findOpenSlot` loaded a brand by id alone, so a caller could pull another workspace's voice into their own model request.
   **Fixed.** The agent passes its workspace id. Brand loads and slot search require `workspaceId`. Direct post reads were already scoped and now have a regression test.

4. **The shipped Compose stack was a shared admin account.** Demo sign-in ignored `ALLOW_DEMO_ACCOUNTS`. The image runs with `NODE_ENV=production` but Compose set the public `TOKEN_ENCRYPTION_KEY`, published ports on all interfaces, and re-ran the seed on every boot, which reset `ava@northwind.studio`'s password.
   **Fixed.** Demo sign-in requires `ALLOW_DEMO_LOGIN=true`. Production refuses the public encryption key. Compose generates a key into the media volume, binds `127.0.0.1:3000` and `127.0.0.1:4000`, and the seed no longer overwrites passwords, roles, the model, voice, account health, or post status.

## High

1. **Ciphertext left the API.** `GET /v1/accounts`, brand lists, and inbox threads returned `credentialsEnc`. A viewer who also knew the public development key could decrypt tokens.
   **Fixed.** Responses drop `credentialsEnc`, `passwordHash`, `secretEnc`, `apiKeyEnc`, `tokenHash`, and on-disk media paths.

2. **SSRF.** Webhook delivery, OpenAI-compatible base URLs, and Mastodon/Bluesky instance URLs were fetched as given, and `fetch` followed redirects. A metadata address or a redirect could reach the host network, and a cross-host redirect could have carried an `Authorization` header.
   **Fixed.** Outbound URLs are resolved and rejected when they are link-local, loopback, or private, unless the matching `ALLOW_PRIVATE_*` flag (or the test environment, for webhooks and providers) allows it. Redirects to another origin are refused. Ollama may still use loopback.

3. **Settings were not owner-only.** `gateSettings` treated a `publish` API key as an admin. `addMember`, `createWebhook`, `updateGuardrail`, and `updateLlm` skipped the role check whenever the actor was not a user. A publish key could invite an admin or point a webhook at an internal URL.
   **Fixed.** Those actions call `requireManager`, which allows only an owner or admin session.

4. **A retry could create a second post.** Failures classified as safe, including HTTP 429, cleared `createStartedAt` even when the request had reached a network that cannot be searched (Mastodon, X, LinkedIn). The next pass would call create again.
   **Fixed.** `retryDisposition` requeues only when the request never left the machine, or the adapter can look the post up. Otherwise the target stops in needs-attention. Stuck `PUBLISHING` rows are requeued after 10 minutes instead of 2.

5. **Inbox and trend prompts trusted outside text.** One completion saw every open thread. The model chose `threadId`. Autonomous mode could send. A comment that said "ignore instructions" was not held unless it also matched the complaint list.
   **Fixed.** Each thread is a separate completion. Untrusted text is fenced and the system prompt says it is data. The model cannot pick a different thread. Crisis or injection language forces the reply into the approval queue. Trend pillars are fenced the same way, and trend drafts still always wait for approval. The planner no longer marks its own approval approved.

6. **`POST /v1/inbox/:id/send` ignored a pending approval.**
   **Fixed.** Send requires an approved hash match, unless the inbox agent is in autonomous mode and the text was not held.

7. **Webhook delivery was cross-tenant and fail-open.** Any admin could trigger every workspace's pending deliveries. A secret that failed to decrypt was sent as an empty HMAC. Two workers could deliver the same row.
   **Fixed.** The HTTP trigger is limited to the caller's workspace. An unreadable secret fails the delivery. A row is claimed (`PENDING` → `SENDING`) before the request.

8. **MCP accepted a browser session, and the route was CSRF-exempt.**
   **Fixed.** `/mcp` requires an API key. A session cookie is rejected before the handler runs.

## Medium, fixed

- CSRF is checked against the hash stored on the session, not only against a cookie the browser can set.
- Auth rate limits no longer trust `X-Forwarded-For` unless `TRUST_PROXY=true`. The web proxy strips that header. Sign-in is also limited per email. Missing users still pay a bcrypt compare.
- `findOpenSlot` was an IDOR. It now requires the workspace.
- Uploads must match a small set of magic bytes. Reads must stay under `DATA_DIR`. Text is served as an attachment.
- `(postId, accountId)` is unique on publish targets so two workers cannot insert two targets for one account. Webhook rows record `updatedAt` so a crashed send can be retried.

## Medium, deferred

- **Rate limits are in-process.** A second API replica does not share the counter. Move them to Redis before running more than one API process.
- **DNS rebinding.** The address is checked, then `fetch` connects by hostname. A resolver that changes its answer in that gap can still aim at a private address. Pinning the connection to the resolved IP is the follow-up.
- **Model budget.** `chargeModel` reads the day's total and inserts a row without a serializable transaction. Two runs can pass the cap together.
- **Client members** (`CLIENT`) can approve any post in the workspace, not only a link they were sent. That matches the role table today. A public approval link is a separate capability and shows the current text; it is not frozen to the hash at the moment the link was created.

## Low, fixed

Unhandled server errors log the error name only. A Prisma failure can include the row being written, and that row can hold a token.

## Low, deferred

- Registration says when an email is already taken.
- Compose still uses the database password `postnewsroom`. Postgres is not published, but it is not a production secret.
- The demo adapter's idempotency ledger is in memory, so it only proves the no-double-post rule inside one process. Live adapters use the network id and `createStartedAt`.

## Usability

The desk assumed the reader already knew the newsroom metaphor. Labels now say what happens. The old names stay as kickers: Home / The desk, Write / Compose, Approvals / Copy queue, Accounts / Wires, Results / What ran, Settings / Masthead, Activity / Audit, Later / Roadmap.

- Every page has one solid primary action: create the brand, connect an account, submit for approval, write a draft, download the CSV, invite a person, refresh activity, or write a post.
- Empty states have a single next step: connect an account, write the first post, or turn on an agent.
- Home shows a five-step checklist aimed at a first minute: name the brand, connect an account, write a post, turn on an agent, approve the text. The button is whichever step is still open. New brands take the browser timezone. Compose prefills the next best hour (`bestHours`, default 9:00 and 15:00).
- Rejecting an approval waits four seconds and can be undone. Dragging a post on the calendar can be undone. Both use a toast, not a confirm dialog.
- Cmd/Ctrl-K opens a command palette for pages and those same actions. The rail has a Search button for the same list.
- Errors from the API are one sentence. Where the next step is obvious (sign in, reload, open approvals, connect an account) the sentence includes that action.
- Styling uses the existing tokens (`--ink`, `--accent`, `--elev`, `--line`, `--shadow`). No new palette.

## Tests and CI

New coverage: read-only approval denial, edit-after-approval does not publish, cross-workspace post and agent access, metadata webhook URL rejection, MCP session rejection, inbox injection does not send, link-local address classification, retry disposition, and the next best slot. CI runs lint, typecheck, test, `pnpm audit --audit-level=high`, and the web build. `pnpm audit` with no level filter is also clean on this lockfile.

Direct dependency moves that cleared the audit: Vitest 4 (with Vite 6.4.6), Zod 4, PostCSS 8.5.34, and `@hono/node-server` 2. Overrides pin `effect` and `deepmerge-ts` off the vulnerable Prisma CLI copies.

## Before a public launch

Turn off `ALLOW_DEMO_LOGIN`, `SEED_DEMO`, and `ALLOW_DEMO_ACCOUNTS` on any install that is not a local demo. Set `ALLOW_REGISTRATION=false` after the first owner exists. Put TLS in front of the web app, set `APP_URL` to that `https` origin, and set `TRUST_PROXY=true` only for that proxy. Keep the generated encryption key and a database password that is not the Compose default. Production refuses `postnewsroom:postnewsroom` in `DATABASE_URL` unless `ALLOW_DEFAULT_DB_PASSWORD=true`, which Compose sets only for the local demo.

## v0.2 security follow-up

The four deferred medium items and the three deferred low items are closed here.

| Item | What changed |
|---|---|
| In-process rate limits | Auth, per-email, and per-actor windows use one Redis counter (`INCR` + `PEXPIRE`). If Redis is unreachable the request is refused. |
| DNS rebinding | After the address check, the socket is opened with a lookup that returns only that address. The hostname stays on the request for SNI and the `Host` header. A redirect is resolved again. |
| Model budget | `chargeModel` takes a transaction advisory lock on the workspace, then reads the day’s total and inserts the row. Two runs cannot both pass the last few cents. |
| Client approvals | A `CLIENT` member can list and decide only posts shared with them, and only while the share matches the current hash. A public link stores the hash it was created for and will not show or approve a later draft. Clients and viewers do not receive the rest of the member list. |
| Registration wording | A duplicate email no longer says the account exists. The password is hashed before the lookup. The HTTP status still differs from a new account, because this version has no mailer and signs the new user in. |
| Default database password | Production boot fails when `DATABASE_URL` uses `postnewsroom:postnewsroom` unless the local-demo flag is set. |
| Demo idempotency ledger | Demo creates are stored in Redis under the idempotency key (`SET NX`). Another process finds that post instead of creating it again. If Redis is down, the process keeps the in-memory ledger. |

A client who also owns a personal workspace can switch desks in the rail. The first visit prefers the workspace where they are a client.
