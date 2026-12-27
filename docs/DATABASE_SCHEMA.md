# Database schema

MongoDB is expected to run as a replica set because workflow, membership, issue, event, notification, and media attachment changes use transactions.

| Collection | Purpose | Important indexes |
|---|---|---|
| `users` | Accounts and consent | unique email, status |
| `sessions` | Opaque server-side sessions | unique token hash, TTL expiry, user |
| `tokens` | Verification and password reset tokens | unique hash, TTL expiry |
| `communities` | Tenant configuration, categories, zones | unique code |
| `memberships` | User role and tenant status | unique community/user, community/status |
| `invites` | Email/code invitations | unique token hash, TTL expiry |
| `issues` | Reports and workflow state | tenant/status, tenant/reporter/clientRequestId, zone/category/status |
| `media` | Private re-encoded image bytes | tenant/uploader, issue, unattached TTL |
| `events` | Immutable issue timeline entries | tenant/issue/order |
| `notifications` | In-app workflow notifications | user/community, event/user/type unique |
| `comments` | Visibility-aware issue discussion | issue/createdAt |
| `counters` | Per-community issue references | community `_id` |

All tenant queries include `communityId`. Media is stored privately in MongoDB in this release and is returned only through an authenticated authorization check.

## Operations

Use MongoDB Atlas continuous backup or `mongodump` for backups. Restore into a new database/cluster first, validate `/api/v1/health/ready`, transaction support, indexes, and application smoke tests, then perform a controlled cutover. Schema changes are additive and must be reviewed, deployed, indexed, and migrated before removing old fields. For deletion requests, disable the user, revoke sessions, remove or anonymize tenant data according to the retention policy, and retain only legally required audit records.
