# NagarSathi API

## Issue workflow

All issue status changes use one endpoint. There are no separate assignment,
cancellation, verification, or reopening endpoints.

```http
POST /api/v1/communities/:communityId/issues/:issueId/transitions
Content-Type: application/json
Cookie: nagarsathi_session=<opaque-session>
```

Every request includes the issue `version`. The API atomically checks that
version, applies the transition, records an immutable event, and creates
notifications in one MongoDB transaction. A stale version returns `409` with
`VERSION_CONFLICT`.

```json
{
  "action": "assign",
  "version": 3,
  "assigneeId": "staff-user-id",
  "note": "Reassigning this task to the evening response team."
}
```

Supported actions are `accept`, `cancel`, `assign`, `set_priority`, `start`,
`submit`, `return`, `verify`, and `reopen`.

The workflow states are `SUBMITTED`, `ACCEPTED`, `ASSIGNED`, `IN_PROGRESS`,
`PENDING_VERIFICATION`, `RESOLVED`, and `CANCELLED`. The normal transition
graph is:

`SUBMITTED -> ACCEPTED -> ASSIGNED -> IN_PROGRESS -> PENDING_VERIFICATION -> RESOLVED`

An administrator may cancel submitted or accepted issues, reassign staff,
change priority, return incomplete verification, and verify work. Staff can
start and submit only work assigned to them. Reporters can withdraw a submitted
issue with reason `WITHDRAWN` and reopen their own resolved issue for seven
calendar days. Administrators can reopen within `ISSUE_RETENTION_DAYS` (365 by
default). Reopening clears the assignment and resolution timestamps, increments
`reopenCount`, and recalculates the due date.

Priorities calculate calendar due dates as follows: `URGENT` 24 hours, `HIGH`
72 hours, `MEDIUM` 7 days, and `LOW` 14 days. Overdue status is derived from
`dueAt` and the active issue state; no scheduled SLA worker is required.

Work submission requires a resolution note of at least 10 characters and
exactly one of an authenticated `AFTER` image or an approved
`noPhotoReason`. An administrator may self-verify only when that administrator
submitted the work, and the exception is recorded in the resolution and event
history.

Invalid workflow rules return `422`; insufficient role permission returns `403`.
Issue and event responses use the existing privacy serializer, so hidden
reporter identities are not exposed to unauthorized members or staff.

Full issue detail responses include a sanitized `allowedActions` string array
for the current authenticated actor. It is derived from the same role,
membership, assignment, reporter-window, retention, and issue-state rules used
by the transition service. It is presentation guidance only; the transition
endpoint remains authoritative and continues to reject unauthorized requests.

## Collaboration and notifications

- `GET /api/v1/communities/:communityId/issues/:issueId/comments` returns visible comments.
- `POST /api/v1/communities/:communityId/issues/:issueId/comments` creates a comment with `{ "body": "..." }`.
- `PATCH /api/v1/communities/:communityId/issues/:issueId/comments/:commentId` hides a comment; administrator only.
- `POST /api/v1/communities/:communityId/issues/:issueId/support` records one support confirmation per member.
- `GET /api/v1/notifications` returns the current user's notifications.
- `PATCH /api/v1/notifications/:notificationId/read` marks one notification read.
- `PATCH /api/v1/notifications/read-all` marks all current-user notifications read.

Comment and support routes first apply issue visibility and tenant checks. A
hidden reporter is serialized as `Reporter`, without exposing the reporter ID.
