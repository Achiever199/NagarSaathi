# Testing strategy

Run `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test`, and `pnpm audit` before release. API integration tests use Supertest against real MongoDB transactions on an `rs0` replica set and cover authentication, issue/media privacy, workflow concurrency, and security isolation.

When available, run Playwright role journeys at 360px, tablet, and desktop widths, plus an accessibility audit. Seed a realistic dataset and inspect important MongoDB queries with `explain('executionStats')`; record p95 reads and error rate from an actual load run rather than inventing metrics.

Release smoke checks:

1. Check live and ready health endpoints.
2. Register/verify/login/logout and reset a password.
3. Report, accept, assign, start, submit evidence, verify, and confirm an issue.
4. Check cross-community, private issue, hidden reporter, and private media isolation.
5. Restart the API/database and verify persistence and transaction capability.

In this environment Docker, a browser runner, and cloud provider access were unavailable; those checks remain explicitly pending in the release report.
