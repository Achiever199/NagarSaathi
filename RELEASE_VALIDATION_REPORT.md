# NagarSathi Release Validation Report

Validation date: 2026-12-23  
Environment: repository workspace on Linux, Node.js v26.2.0, local MongoDB 8 replica-set binary, Docker CLI 29.5.2 without Compose plugin or Docker socket access.

## Executive result

The available API, build, health, security, transaction, seed, index, persistence, and restart checks passed. Docker Compose, browser E2E, accessibility, external email/media providers, and native backup/restore were not executed because the required runtimes or credentials were unavailable. This report does not claim production readiness.

## Phase 1 — environment inspection

| Test | Procedure | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| Repository configuration inspection | Read `README.md`, Compose, both Dockerfiles, `.env.example`, package manifests, seed, health routes | Required services and variables are identifiable | MongoDB/rs0, API, web, Mailpit, pnpm workspace, health endpoints, and local variables were identified | PASS | `docker-compose.yml`, `.env.example`, `apps/api/src/config.ts`, `apps/api/src/server.ts` |
| Secret exposure review | Inspect command output and seed logging | Secrets must not be emitted | Seed reports account status only; request logger redacts cookies/passwords/tokens | PASS | `apps/api/src/seed.ts`, `apps/api/src/app.ts` |
| Required local variables | Compare `.env.example` and production template | Local and production configuration documented | Local variables are documented; production template includes Atlas, origins, cookies, proxy, email, and media settings | PASS | `.env.example`, `.env.production.example` |

Required local services are MongoDB replica set `rs0`, Express API on port 4000, Next.js on port 3000, and Mailpit for local email. Production additionally requires Atlas, HTTPS frontend/API origins, `EMAIL_ADAPTER=http`, `EMAIL_FROM`, provider URL/key, and a secret-managed MongoDB URI.

## Phase 2 — Docker verification

| Test | Command/procedure | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| Docker CLI | `docker --version` | Docker available | Docker 29.5.2 available | PASS | Command output |
| Compose configuration | `docker compose config` | Compose plugin validates file | `docker: unknown command: docker compose`; no Compose plugin installed | NOT EXECUTED | Command output |
| Docker daemon | `docker info` | Daemon accessible | Permission denied for `/var/run/docker.sock` | NOT EXECUTED | Command output |
| Image builds/startup/health | `docker compose up --build` | Containers build, start, and become healthy | Could not execute without Compose/daemon | NOT EXECUTED | No container evidence available |
| Replica-set init/API/web container checks | Compose runtime procedure | rs0 primary, API ready, frontend reachable | Not executed | NOT EXECUTED | Blocked by Docker runtime |

## Phase 3 — database verification

| Test | Command/procedure | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| MongoDB connection and primary | Started temporary `mongod --replSet rs0 --port 27021`; initialized with `mongosh` | Writable primary elected | `primary: true` | PASS | `mongosh db.hello()` output |
| Transaction | Started a MongoDB session/transaction and inserted a marker | Transaction commits | `transaction: 1` | PASS | `mongosh` validation output |
| Seed idempotency | Ran `pnpm db:seed` twice with validation-only credentials | Counts do not duplicate | `users: 3`, `communities: 1`, `memberships: 3` after both runs | PASS | Seed logs and count query |
| Schema indexes | Queried `nagarsathi_validation.issues.getIndexes()` | Tenant/idempotency/status indexes exist | `_id_`, tenant, unique client request, status, and zone/category indexes present | PASS | Index list in command output |
| Persistence after restart | Stopped MongoDB, restarted same `/tmp/nagarsathi-validation-db`, queried data | Seeded data remains | `users: 3`, `communities: 1`, `primary: true` | PASS | Restart query output |
| Connectivity recovery | Restarted database and reconnected with a fresh client | Application can reconnect to primary | Fresh `mongosh` connection succeeded after restart | PASS | Restart query output |
| Native backup/restore | `mongodump`/`mongorestore` exercise | Restore data and media into isolated database | Binaries are not installed; no native dump/restore executed | NOT EXECUTED | `command -v mongodump` and `command -v mongorestore` returned no path |

## Phase 4 — browser end-to-end testing

| Test | Procedure | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| Playwright availability | Check for browser/Playwright runtime | Browser runner available | No browser runner/Playwright dependency available | NOT EXECUTED | Environment inspection |
| Member login/report/photo/list | Browser journey against running web/API | Complete member flow | Not executed | NOT EXECUTED | Browser runtime unavailable |
| Admin accept/assign/verify | Browser journey with real data | Admin actions work | Not executed | NOT EXECUTED | Browser runtime unavailable |
| Staff start/evidence | Browser journey with real data | Staff actions work | Not executed | NOT EXECUTED | Browser runtime unavailable |
| Member confirmation | Browser journey after verification | Member confirms resolution | Not executed | NOT EXECUTED | Browser runtime unavailable |

The API integration suite has already executed the corresponding server-side workflow and authorization paths against real MongoDB: 4 files and 26 tests passed.

## Phase 5 — security verification

| Test | Procedure | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| Cross-community isolation | API security integration tests | Inaccessible tenant resources return 404 | Passed | PASS | `apps/api/src/security.test.ts` |
| Hidden reporter identity | API issue serialization tests | Other members see `Reporter` and no reporter ID | Passed | PASS | Issue integration suite |
| Private image access | API media authorization tests | Unauthorized retrieval denied | Passed | PASS | Issue integration suite |
| Session revocation | Auth tests after logout/removal/reset/expiry | Revoked session denied | Passed | PASS | Auth integration suite |
| Unauthorized role operations | Auth/workflow/security tests | Role restrictions enforced server-side | Passed | PASS | 26-test integration suite |
| Concurrent transitions | Workflow version conflict test | One update wins; stale update conflicts | Passed | PASS | Workflow integration suite |
| Invalid transitions | Workflow transition matrix tests | Invalid actions rejected | Passed | PASS | Workflow integration suite |
| Last administrator protection | Membership test | Last admin cannot demote/remove | Passed | PASS | Auth integration suite |

## Phase 6 — frontend quality

| Test | Procedure | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| Production frontend build | `pnpm build` | Next.js build succeeds | Passed; 21 routes built | PASS | Build output |
| Desktop/tablet/360px layouts | Browser viewport inspection | Responsive layout works | No browser runtime | NOT EXECUTED | Browser unavailable |
| Dashboards/forms/navigation/loading/error states | Browser role inspection | UI flows operate against live data | No browser runtime | NOT EXECUTED | Browser unavailable |
| Accessibility audit/keyboard labels | Automated/manual browser audit | No critical accessibility defects | Not executed | NOT EXECUTED | Browser/a11y tooling unavailable |

## Phase 7 — backup and recovery

| Test | Procedure | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| Database restart recovery | Reused the same MongoDB data directory after shutdown | Users/community remain consistent | Passed: 3 users and 1 community remained | PASS | Phase 3 restart query |
| Backup and restore | `mongodump` archive and isolated `mongorestore` | Issues/users/events/media restored and readable | Native tools unavailable; no backup archive or restore performed | NOT EXECUTED | Tool availability check |
| Restored application run | Start API against restored database | API ready and media authorized | Not applicable without restore | NOT EXECUTED | Blocked by backup step |

## Existing automated verification

Executed during release preparation:

- TypeScript checks: PASS
- Lint: PASS
- Production build: PASS
- API integration: 26/26 tests PASS against a real MongoDB `rs0`
- Health readiness/live probe against a real temporary replica set: PASS
- Dependency audit was previously run successfully with zero advisories; a later rerun was blocked by registry DNS/network access and is not counted as a new pass here.

## Remaining defects and release blockers

1. Docker Compose validation and container smoke testing require a Compose plugin and Docker daemon access.
2. Browser E2E, responsive checks, and accessibility require a browser runtime.
3. Native backup/restore requires `mongodump`/`mongorestore` or an Atlas backup environment.
4. External email and private Cloudinary-compatible media provider integration were not tested with real credentials.
5. The current media implementation uses private MongoDB storage; Cloudinary is not claimed as an implemented adapter.

Until blockers 1–3 are completed in the target environment, NagarSathi must not be labeled production-ready.
