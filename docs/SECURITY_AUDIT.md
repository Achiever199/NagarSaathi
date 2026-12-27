# NagarSathi security audit

Date: 2026-12-23

This review is against the repository PRD reference and implemented authorization model. It is not a penetration test or production-security certification.

## Results

| Area | Result | Evidence |
| --- | --- | --- |
| Passwords and sessions | Pass | Argon2id, opaque 32-byte tokens, SHA-256 token hashes, HttpOnly/SameSite cookies, idle/absolute expiry, logout/reset revocation. |
| RBAC and tenant isolation | Pass in tested paths | Server-side membership checks and 404 isolation for inaccessible tenant resources. |
| Issue/media privacy | Pass in tested paths | Admin-only/private-premises resources and media are denied to unauthorized members; media is private and `no-store`. |
| Hidden reporter privacy | Pass in tested paths | Unauthorized serializers omit reporter IDs and use `Reporter`. |
| Comments/notifications | Pass in tested paths | Comments enforce issue visibility; notifications are filtered to active memberships. |
| CSRF/origin and CORS | Improved | Production state-changing cookie requests require an Origin; configured origins are checked; production no longer defaults to localhost. |
| Security headers and caching | Improved | API and Next responses set nosniff, frame denial, referrer policy, permissions policy, no-store; web adds CSP; production API adds HSTS. |
| Rate limiting | Added | In-process IP limits cover auth and API traffic. This is not a distributed limiter. |
| Injection/XSS | Pass in reviewed routes | Strict Zod schemas, enums, ObjectId checks, tenant filters, React escaping, and no `dangerouslySetInnerHTML`. |
| File uploads | Pass in tested paths | Multer size limit, Sharp decoding/re-encoding, format allow-list, metadata removal, ownership and attachment checks. |
| Logging/errors | Pass with caveat | Pino redacts cookies/passwords/tokens and responses are generic; generated seed credentials must not enter shared logs. |
| Email failures | Improved | Failed verification/reset/invitation delivery removes the undeliverable token/record. |

## Dependency audit

`pnpm audit` was executed after upgrading Mongoose, Sharp, Zod, Multer,
Vitest/Vite, and PostCSS. Final result: 0 critical, 0 high, 0 moderate, and
0 low advisories.

## Residual risks

- Multi-replica production needs a shared Redis or gateway rate limiter.
- No external penetration test, WAF, centralized secrets manager, or browser security scanner was available.
- `docs/PRD.md` is a short reference stub; detailed requirements remain in the supplied review document.
