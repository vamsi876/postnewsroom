# Security

PostNewsroom stores social tokens and model keys. Report a vulnerability privately through GitHub Security Advisories on https://github.com/vamsi876/postnewsroom.

Please include what you can do, what you expected, and a version or commit. Give us a chance to ship a fix before you publish the details.

Do not open a public issue for an unfixed token leak, an authentication bypass, or a way to publish without the approval the workspace required.

## OWASP

| Risk | What this edition does |
|---|---|
| Broken access control | Every route is public, `gate(scope)`, or `gateSettings`. Queries include the workspace id. Media reads are scoped to the workspace. |
| Cryptographic failures | Tokens and model keys use AES-256-GCM. API keys and sessions are stored as SHA-256. The Compose key is a known development value and is logged as such. |
| Injection | Prisma parameterizes SQL. Zod limits string length before it reaches the database. |
| Insecure design | Publishing cannot mark a post live without a permalink. An edit invalidates the approval hash. |
| Security misconfiguration | Security headers on API responses: `nosniff`, `no-referrer`, `DENY` frames. |
| Vulnerable components | Dependencies are pinned by the lockfile. CI installs with `--frozen-lockfile`. |
| Auth failures | Session cookies are httpOnly. Cookie mutations require a CSRF token. Sign-in is rate-limited. Passwords are bcrypt. |
| Integrity failures | Webhooks are HMAC-SHA256 (`X-Hub-Signature-256`). |
| Logging failures | The audit log records actor, action, and target. It does not store raw tokens. |
| SSRF | Webhook URLs are whatever an admin saves. Delivery is server-side. Do not point them at internal admin panels you do not intend to call. |

## What we already try to do

- AES-256-GCM for tokens and model keys.
- Session cookies are httpOnly. Mutations need a CSRF token.
- API keys are stored as SHA-256 hashes and carry scopes.
- Rate limits on sign-in and on authenticated traffic.
- The development encryption key in Docker Compose is public. Replace it before real accounts are connected.
