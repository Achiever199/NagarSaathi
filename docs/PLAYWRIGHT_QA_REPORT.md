# NagarSathi Playwright QA Report

Date: 2026-12-24

## Verification boundary

This report records only checks that actually executed in the local development environment. Chromium 1.66.1 was used through Playwright 1.66.1. The API used a local MongoDB `rs0` replica set on port 27018; the database was reset and seeded with process-only generated demo passwords for authenticated runs. No password is recorded here.

## Environment and commands

- Browser: installed Chromium, Playwright 1.66.1, headless mode.
- Frontend: Next.js dev server at `http://127.0.0.1:3000`.
- API: Express dev server at `http://127.0.0.1:4000`.
- Database: MongoDB replica set `rs0`, elected primary confirmed with `db.hello().isWritablePrimary`.
- Seed: `pnpm db:seed` with `DEMO_*_PASSWORD` supplied in-process.
- E2E: `pnpm exec playwright test --config=playwright.config.ts`.
- Static checks: `pnpm typecheck`, `pnpm lint`, `pnpm test`.

## PASS

| Check | Result | Evidence |
| --- | --- | --- |
| API readiness and elected MongoDB primary | PASS | Health readiness returned `status: ok`, `database: connected`, `replicaSet: primary`. |
| API automated suite | PASS | 6 files, 31 tests passed against the replica set. |
| Type checking | PASS | `pnpm typecheck` completed for contracts, API, and web. |
| Lint/type-based lint scripts | PASS | `pnpm lint` completed successfully. |
| Member registration guidance and seeded login | PASS | Ran at 360, 390, and 768px. |
| Member issue report confirmation and submission | PASS | Ran at 360, 390, and 768px with real API/MongoDB data. |
| Member issue details and comment interaction | PASS | Ran at 360, 390, and 768px with persisted data. |
| Admin/staff authenticated surfaces | PASS | Ran at 360, 390, and 768px. |
| Malformed tenant isolation request | PASS | Authenticated browser fetch to an invalid community returned 404. |
| Public pages, axe, and horizontal overflow | PASS | 360, 390, 768, 1024, and 1440px public checks executed. |
| Authenticated axe and overflow checks | PASS | Dashboard, issues, report, and notifications at 360, 390, and 768px. |
| Mobile drawer behavior | PASS | Drawer open/close at 360, 390, and 768px; desktop sidebar logic at 1024px. |
| Screenshots | PASS | Actual screenshots captured under `docs/playwright-screenshots/`. |

The authenticated suite produced 21 passing tests across 360, 390, and 768px. The clean 1440px public screenshot test passed.

## FAIL

No corrected application assertion is currently failing in the executed 360/390/768 suite.

Observed and fixed during diagnosis:

- Next dev CSP blocked `unsafe-eval`, preventing React hydration and allowing a native credential-bearing form GET. Development CSP is now scoped to the dev bundle; production remains strict, and auth submit controls remain disabled until hydration.
- Public and authenticated color contrast violations were fixed in the shared palette and homepage card.

## BLOCKED

- A complete authenticated 1024/1440 rerun was not completed after final corrections. One attempt was blocked by a stale Next dev process causing `ERR_ABORTED`; the clean 1440 public run subsequently passed.
- Full browser assignment, staff evidence submission, admin verification, and member confirmation as one UI journey were not executed by this suite.
- Real two-community cross-community isolation was not browser-tested; the malformed community request was tested.

## NOT TESTED

- External email delivery, cloud/private media provider access, backup/restore, and keyboard-only journey.
- Authenticated axe checks at 1024px and 1440px.

## Browser warnings and network notes

Next development emitted Fast Refresh and `allowedDevOrigins` warnings. During issue-page development navigation, transient 404/500 resource responses appeared while Next recompiled; the completed member issue test still passed. These are not production-network evidence.

## Screenshots

- [mobile home](playwright-screenshots/mobile-360-_.png)
- [mobile about](playwright-screenshots/mobile-360-_about.png)
- [mobile how it works](playwright-screenshots/mobile-360-_how-it-works.png)
- [mobile login](playwright-screenshots/mobile-360-_login.png)
- [mobile registration](playwright-screenshots/mobile-360-_register.png)
- [desktop home](playwright-screenshots/desktop-1440-_.png)
- [desktop about](playwright-screenshots/desktop-1440-_about.png)
- [desktop how it works](playwright-screenshots/desktop-1440-_how-it-works.png)
- [desktop login](playwright-screenshots/desktop-1440-_login.png)
- [desktop registration](playwright-screenshots/desktop-1440-_register.png)

