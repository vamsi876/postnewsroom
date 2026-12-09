# Security

PostNewsroom stores social tokens and model keys. Report a vulnerability privately through GitHub Security Advisories on https://github.com/vamsi876/postnewsroom.

Please include what you can do, what you expected, and a version or commit. Give us a chance to ship a fix before you publish the details.

Do not open a public issue for an unfixed token leak, an authentication bypass, or a way to publish without the approval the workspace required.

## OWASP

| Risk | What this edition does |
|---|---|
| Broken access control | Every route is public, `gate(scope)`, or `gateSettings`. Queries include the workspace id. Media reads are scoped to the workspace. |
| Cryptographic failures | Tokens and model keys use AES-256-GCM. API keys and sessions are stored as SHA-256. Compose generates a per-install encryption key. Production refuses the public development key. |
| Injection | Prisma parameterizes SQL. Zod limits string length before it reaches the database. Inbox and trend text is fenced as untrusted data. |
| Insecure design | A post is sent only when an approval matches the current draft hash. An edit invalidates that approval. Publishing cannot mark a post live without a permalink. |
| Security misconfiguration | Security headers on API and web responses: `nosniff`, `no-referrer`, `DENY` frames. Compose binds the web and API ports to 127.0.0.1. |
| Vulnerable components | Dependencies are pinned by the lockfile. CI installs with `--frozen-lockfile` and runs `pnpm audit`. |
| Auth failures | Session cookies are httpOnly. Cookie mutations require a CSRF token bound to that session. Sign-in is rate-limited in Redis, shared by every API process. If Redis is unreachable, sign-in is refused. Passwords are bcrypt. Demo sign-in is off unless `ALLOW_DEMO_LOGIN=true`. |
| Integrity failures | Webhooks are HMAC-SHA256 (`X-Hub-Signature-256`). A delivery with an unreadable secret is not sent. |
| Logging failures | The audit log records actor, action, and target. It does not store raw tokens. Server errors log a name, not the request body. |
| SSRF | Webhook, model, and provider URLs are resolved and refused when an address is link-local, loopback, or private, unless an explicit env flag allows it. The socket is then pinned to that address. Redirects to another host are refused. |

## What we already try to do

- AES-256-GCM for tokens and model keys.
- Session cookies are httpOnly. Mutations need a CSRF token that matches the session.
- API keys are stored as SHA-256 hashes and carry scopes. A read key cannot approve.
- Rate limits on sign-in and on authenticated traffic live in Redis. `X-Forwarded-For` is ignored unless `TRUST_PROXY=true`.
- A client member can approve only a post that was shared with them at the current draft hash. A public approval link is bound to the hash it was created for.
- A network that must download a file gets a 15-minute unguessable link. The token is stored as a hash. The file path is checked against the media directory before it is read.
- Production refuses the public encryption key and the default database password `postnewsroom:postnewsroom` unless `ALLOW_DEFAULT_DB_PASSWORD=true`.
- Docker Compose generates `TOKEN_ENCRYPTION_KEY` into the media volume. Set your own before you treat the install as production, and keep it. Losing it makes stored tokens unreadable on purpose.
- Demo sign-in (`ALLOW_DEMO_LOGIN`) and the seeded password are for a local desk. Turn them off before the service is reachable beyond localhost.
