# Architecture

## Release topology

The web application is a stateless Next.js deployment, the API is an always-on stateless Express process, MongoDB Atlas provides a replica set for transactions, and private media is authorized through the API. Production configuration is validated at API startup; see [DEPLOYMENT.md](DEPLOYMENT.md).

The workspace contains a Next.js web application, an Express/Mongoose API, and a shared Zod contracts package. Docker Compose runs web, API, a single MongoDB replica-set member, and an idempotent initialization job.

The API starts only after the init job has elected `rs0` primary, and its readiness endpoint independently verifies both the Mongoose connection and writable-primary state. The web application rewrites `/api/*` to the API service and exposes a small connection-status component.

The issue module now persists issues, media, events, notifications, comments, and issue counters in MongoDB. Media bytes are private MongoDB data re-encoded by Sharp; `/communities/{id}/media/{id}` is an authorized API response with `no-store`, never a static asset. Issue, comment, and media routes use tenant membership middleware, visibility policy, allow-list serializers, cursor pagination, and content-hashed idempotency.

Issue lifecycle is centralized in `apps/api/src/issues/workflow.ts`. The single
transition endpoint performs expected-version checks, tenant/role checks,
state changes, immutable events, notifications, and media attachment inside a
MongoDB transaction. Staff membership removal uses the same workflow service
to requeue active assignments while preserving pending-verification evidence.
All workflow responses continue to use tenant-scoped allow-list serializers.

The web application uses a shared TanStack Query client and centralized API
helper. `AppShell` provides responsive desktop sidebar, mobile navigation,
role-aware links, and consistent loading/error handling. Member, staff, and
administrator dashboards query the live issue and notification APIs; no
business statistics or issue lists are hard-coded. Comments, support
confirmation, notification read state, and issue actions are all server
authorized.
