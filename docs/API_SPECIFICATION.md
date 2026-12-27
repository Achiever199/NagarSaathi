# API specification

Base path: `/api/v1`. Authentication uses an opaque `HttpOnly` session cookie; state-changing cookie requests require an allowed `Origin`.

## Health

- `GET /health/live` — process liveness.
- `GET /health/ready` — MongoDB connection and elected replica-set primary.

## Authentication

`POST /auth/register`, `GET/POST /auth/verify`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/forgot`, `GET/POST /auth/reset`, `GET /auth/me`, and `GET /auth/me/memberships`.

## Tenant and issue operations

Communities expose membership, invitation, and member-management endpoints under `/auth/communities/:communityId`. Issue operations are under `/communities/:communityId/issues`: create, list with cursor/filter parameters, detail, media upload/retrieval, comments, support, notifications, and the single workflow endpoint:

`POST /communities/:cid/issues/:id/transitions`

Authenticated location endpoints are `GET /location/search?q=...`, `GET /location/reverse?lat=...&lng=...`, and `POST /location/details`. They normalize India-restricted provider results and never expose provider credentials. Issue `location` may include valid `lat`, `lng`, optional `accuracyM`, and an optional structured `address`; exact location remains subject to existing issue authorization.

Transitions are validated centrally and require the current `version`. A stale version returns `409`. Inaccessible tenant resources return `404`.

Issue detail responses include sanitized `allowedActions` values for the current actor. Clients may use these values to show eligible workflow controls, but all transitions remain server-authorized.

Engagement endpoints include `GET /communities/:communityId/activity` for community-visible, newest-first activity with `status`, `categoryKey`, `zoneId`, and cursor filters; `POST /communities/:communityId/issues/:issueId/support` to atomically toggle the current member's confirmation; and the existing comment endpoints. Confirming-user identities are never serialized. Confirmation uses the PRD-approved `Issue.confirmedBy` array with `$addToSet`/`$pull`; reporters, cancelled issues, admin-only issues, and non-members are rejected.

Administrator endpoints require an active `ADMIN` membership: `GET /communities/:communityId/admin/overview` returns real MongoDB metrics and rule-based insights with optional UTC `from`/`to` ISO date bounds; `GET /communities/:communityId/admin/queue` returns cursor-paginated, tenant-scoped operational rows with priority/status/category/zone/assignee/date filters; and `GET /communities/:communityId/admin/workload` returns active staff workload, completed, overdue, pending-verification, and latest activity values. Empty datasets return zero/null metrics and empty series rather than placeholder values.

Administrator endpoints require an active `ADMIN` membership: `GET /communities/:communityId/admin/overview` returns real MongoDB metrics and rule-based insights with optional UTC `from`/`to` ISO date bounds; `GET /communities/:communityId/admin/queue` returns cursor-paginated, tenant-scoped operational rows with priority/status/category/zone/assignee/date filters; and `GET /communities/:communityId/admin/workload` returns active staff workload, completed, overdue, pending-verification, and latest activity values. Empty datasets return zero/null metrics and empty series rather than placeholder values.

The complete transition payload and action matrix is maintained in [API.md](API.md). Error responses have the form `{ error: { code, message, requestId } }`; private endpoints send `Cache-Control: no-store`.
