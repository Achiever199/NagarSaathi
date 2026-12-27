# Implementation plan

## Foundation (this task)

- Monorepo and shared TypeScript/Zod contracts.
- Docker Compose with persistent MongoDB `rs0` and health-gated startup.
- API lifecycle, logging, error handling, live/readiness health checks.
- Next.js/Tailwind/shadcn-compatible UI foundation and API proxy.

## Product increments

1. Auth and opaque sessions.
2. Seeded communities and membership/invites.
3. Tenant policy and issue reporting/media.
4. Workflow, comments, support, notifications, and admin views.
5. Security, replica-set integration, end-to-end, backup/restore, and acceptance criteria AC1–AC16.
