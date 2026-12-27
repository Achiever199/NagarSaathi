# Task tracker

## Completed in foundation task

- [x] Created pnpm workspace structure for `apps/web`, `apps/api`, and `packages/contracts`.
- [x] Added Docker Compose services for web, API, MongoDB, and idempotent replica-set initialization.
- [x] Added named MongoDB volume and health/dependency conditions.
- [x] Added API live/readiness endpoints, startup primary wait, graceful shutdown, request logging, and centralized errors.
- [x] Added Next.js responsive branded shell, Tailwind setup, API rewrite, and connection loading/error states.
- [x] Added shared Zod response contracts and root development/build/typecheck/lint/test/seed scripts.
- [x] Added architecture and implementation documentation.

## Authentication and authorization task

- [x] Added User, Session, Token, Community, Membership, and Invite Mongoose models with unique, tenant, and TTL indexes.
- [x] Added Argon2id registration/login, opaque hashed sessions, idle/absolute expiry, logout, verification, forgot-password, reset, and current-user endpoints.
- [x] Added explicit POST token confirmation flow and configurable console/Mailpit email adapter.
- [x] Added active/pending membership lookup, email/code invitation redemption, admin member listing, role/status changes, and demo seed accounts.
- [x] Added server-side tenant membership/role middleware, origin validation, 404 isolation, last-admin protection, and transactional membership changes.
- [x] Added frontend registration, login, verification, forgot/reset, protected dashboard, unauthorized/forbidden pages, and role-aware membership display.
- [x] Added explicit invitation acceptance page with pending-approval feedback.

## Issue reporting and media task

- [x] Added Issue, Media, Event, Notification, and issue sequence counter models with tenant/idempotency/media indexes.
- [x] Added server-side issue validation against community categories and zones, private-premises visibility enforcement, GPS/location-note support, and HAZARD capture.
- [x] Added authenticated multipart media upload, Sharp re-encoding, metadata removal, 3 MB/type validation, private MongoDB storage, authorized retrieval, attachment ownership checks, and unattached cleanup.
- [x] Added issue creation idempotency with content comparison, transactional media attachment, event creation, and admin notifications.
- [x] Added cursor-paginated lists, server-side filters, authorized detail/history, hidden-reporter sanitization, and five-item similar issue suggestions.
- [x] Added report, community list, my reports, issue detail, image preview, GPS, validation, and submission-success frontend flows.
- [x] Added real-MongoDB integration coverage for creation, validation, privacy, media authorization, metadata stripping, idempotency, attachment ownership, and cross-community isolation.
- [x] Added real-MongoDB integration coverage for auth, reset, logout, expiry, cross-community access, escalation, removal, last-admin protection, and invitations.

## Issue lifecycle and workflow task

- [x] Added one centralized, transactional transition API for acceptance, cancellation, assignment, reassignment, start, completion submission, return, verification, priority changes, and reopening.
- [x] Added workflow state validation, actor permissions, reason codes, reporter/admin reopening windows, calendar due dates, optimistic version checks, immutable events, and notifications.
- [x] Added AFTER evidence ownership checks, no-photo completion reasons, administrator self-verification auditing, and staff-removal requeue/unassignment handling.
- [x] Added real-MongoDB coverage for valid/invalid transitions, role restrictions, concurrent versions, reassignment, evidence, reopening boundaries, self-verification, and staff removal.
- [x] Documented the transition contract in `docs/API.md`.

## Complete frontend and dashboards task

- [x] Added premium responsive public experience with landing, About, How it works, authentication entry points, and emergency/government-service disclaimers.
- [x] Added shared TanStack Query API client, responsive desktop sidebar, mobile bottom navigation, role-aware navigation, loading/empty/error states, and Lucide icon styling.
- [x] Added live MEMBER, STAFF, and ADMIN dashboards with issue queues, assigned work, report views, due dates, overdue states, and role-aware actions.
- [x] Added React Hook Form + Zod reporting flow with community-configured categories/zones, image selection, GPS, duplicate suggestions, and real submission APIs.
- [x] Added reusable issue detail timeline, comments, support confirmation, workflow actions, private media rendering, notifications/read state, member management, and profile screens.
- [x] Added API support for visibility-aware comments, administrator comment hiding, support confirmation, and marking notifications read.
- [x] Production frontend build passed for all 21 routes.

## Security and quality assurance task

- [x] Audited authentication, sessions, authorization, tenant isolation, media, validation, CSRF/origin, CORS, headers, caching, logging, and dependency exposure.
- [x] Added production security headers/CSP, stricter production origin handling, no-store API responses, request throttling, active-membership notification filtering, and email-failure cleanup.
- [x] Added focused security integration coverage for headers, origin rejection, private issue/comment isolation, comment hiding, notification isolation, and absent analytics routes.
- [x] Upgraded audited dependencies and verified `pnpm audit` reports zero advisories.
- [x] Added `docs/SECURITY_AUDIT.md`, `docs/TEST_RESULTS.md`, and `docs/KNOWN_ISSUES.md`.
- [x] Complete source integration suite passed: 26 tests against a real MongoDB `rs0` replica set.
- [ ] Execute Playwright role journeys and responsive browser checks when a browser runner is available.
- [ ] Execute accessibility automation, load/p95 measurement, explain-plan review on a realistic dataset, backup/restore, and MongoDB fault-injection drills.

## Pending

- [x] Installed pnpm through the available package runner and generated/committed `pnpm-lock.yaml`.
- [ ] Add shadcn/ui components as product screens are built.
- [ ] Implement remaining v3 PRD business modules: comments, stats, and expanded admin screens.
- [ ] Add unit, API integration, Playwright, security, backup/restore, and transaction tests.
- [x] Add issue workflow transitions and assignment actions.
- [x] Issue-level visibility and assigned-staff access policy are represented in issue authorization and workflow transitions.
- [ ] Run `docker compose up --build` once Docker Compose v2 and Docker daemon access are available in the environment; verify persistence and a transaction.

## Verification notes

- [x] Workspace TypeScript checks pass.
- [x] API and contracts compile; Next.js production build passes.
- [ ] Docker runtime verification is pending host support: this environment has no Compose plugin and denies access to `/var/run/docker.sock`.
- [ ] Local MongoDB runtime verification is pending host networking permissions.
- [x] Authentication integration suite passed: 6 tests against a temporary MongoDB `rs0` replica set with real data.
- [x] Issue/media integration suite passed: 7 tests against a temporary MongoDB `rs0` replica set with real data and Sharp image bytes.
- [x] Workflow integration suite passed: 9 tests against a temporary MongoDB `rs0` replica set with real data.

## Final release task

- [x] Added production configuration template, HTTPS/origin validation, cookie-domain support, HTTP email adapter, proxy configuration, and production-safe seed behavior.
- [x] Added release documentation for deployment, schema, API, security, testing, demo operation, and backup/restore/data procedures.
- [x] Added final release report with executed evidence and explicit environmental limitations.
- [ ] Run Docker Compose build/start, browser journeys, accessibility automation, load test, explain plans, and backup/restore against the target environment.

## Community engagement and trust task

- [x] Added tenant-scoped community activity feed with status/category/zone filters, cursor pagination, newest activity sorting, and visibility enforcement.
- [x] Added atomic `I see this too` confirmation toggle using the existing `Issue.confirmedBy` array; self, cancelled, restricted, and cross-community confirmation attempts are rejected.
- [x] Added hidden-comment placeholders and comment-created activity notifications for accessible reporters, assignees, and administrators.
- [x] Added engagement-safe issue response fields for confirmation count/state without exposing confirming-user identities.
- [x] Added focused engagement tests for feed isolation, confirmation toggle/self-protection, comment notifications/moderation placeholders, and cancelled/private suggestion restrictions.
- [x] Added responsive community feed and confirmation/discussion presentation to the existing issue screens.
- [ ] Browser validation of engagement UI, report image previews, submission confirmation dialog, hazard warning, and responsive layouts remains pending because no browser runner is available.

## Smart administration and accountability task

- [x] Added admin-only aggregation endpoints for overview metrics, date-bounded trends, median resolution time, reopen counts, and generated operational insights.
- [x] Added tenant-scoped cursor-paginated operational queue with priority, status, category, zone, assignee, and date filters; queue rows include due/overdue, assignment, progress, and responsible-person fields.
- [x] Added staff workload aggregation with active, completed, overdue, pending-verification, and latest activity values.
- [x] Added justified queue indexes for assignee/status, due/status, and newest tenant issue pagination.
- [x] Enhanced the existing admin dashboard with live metrics, empty-state handling, date controls, category/time visualizations, insights, workload, and queue entry point.
- [x] Added real-MongoDB administration tests for metric accuracy, empty ranges, overdue logic, workload, queue filtering, and community isolation.
- [ ] Browser screenshots, visual responsive review, and production-sized `explain('executionStats')` benchmarking remain pending; no browser runtime or realistic production dataset is available in this environment.

## Playwright target-environment QA

- [x] Verified installed Playwright 1.66.1 and Chromium runtime.
- [x] Added reusable five-viewport Playwright configuration and role-aware E2E tests.
- [x] Added axe-core integration, screenshots, overflow checks, and protected-route checks.
- [x] Fixed dev CSP hydration failure, pre-hydration auth submission risk, shared contrast violations, and breakpoint-aware navigation assertions.
- [x] Captured real mobile-360 and desktop-1440 public screenshots under `docs/playwright-screenshots/`.
- [x] Ran typecheck, lint, and 31 API tests successfully.
- [x] Ran the authenticated browser suite successfully at 360, 390, and 768px; public route checks passed at 1024 and 1440px.
- [ ] Complete authenticated 1024/1440 rerun, keyboard-only journey, true two-community browser isolation, and full UI assignment/evidence/verification workflow.
- [x] Added `docs/PLAYWRIGHT_QA_REPORT.md` and `docs/PLAYWRIGHT_FINDINGS.md` with PASS, FAIL, BLOCKED, and NOT TESTED boundaries.

## Master frontend redesign mission

- [x] Audited the complete frontend information architecture, styles, shared components, responsive behavior, accessibility risks, and technical constraints in `docs/UI_UX_AUDIT.md`.
- [x] Added the forest/ivory/sage/terracotta design tokens, typography stacks, focus treatment, and reduced-motion rules.
- [x] Added reusable button, badge/status, empty, error, and skeleton primitives under `apps/web/components/ui`.
- [x] Refreshed the application shell, landing page, and dashboard styling while preserving existing backend/API/auth/RBAC behavior.
- [x] Documented the implemented design system in `docs/DESIGN_SYSTEM.md` and the redesign verification in `docs/UI_UX_REDESIGN_REPORT.md`.
- [x] Web typecheck and production build pass.
- [ ] Complete primitive migration across every existing detail/form/table surface.
- [ ] Run browser screenshots, role journeys, responsive review, and automated accessibility checks when browser tooling is available.
- [x] Added `docs/REDESIGN_PLAN.md` and recorded the active design-system run under `.design-system/`.
- [x] Migrated community feed and issue list to shared status, loading, error, and empty-state primitives.
- [ ] Continue migration of issue detail, report form, admin queue, staff/member surfaces, and notifications to shared primitives.

## Final UI/UX review

- [x] Started the real Next.js application and verified live HTTP responses for eight major route shells.
- [x] Fixed source-proven interaction/accessibility issues in the mobile shell, shared controls, connection status, members invite flow, metadata, community feed, and issue list.
- [x] Created `docs/FINAL_UI_UX_REVIEW.md` with 15 ranked findings, dispositions, commands, and environment limitations.
- [ ] Browser rendering, before/after screenshots, viewport sweep, keyboard review, and automated accessibility audit remain blocked because no browser runtime is installed.
- [x] API integration tests passed after starting a temporary MongoDB replica set with host networking.

## Final UI/UX unresolved-fix pass

- [x] Added responsive administrator queue cards while preserving the desktop table and issue links.
- [x] Made the issue discussion composer stack responsively with accessible labels and touch targets.
- [x] Replaced native report confirmation with a focus-managed confirmation dialog, loading state, and error state.
- [x] Added object URL creation/revocation helpers, cleanup on file changes/unmount, and a passing lifecycle test.
- [x] Added sanitized server-derived `allowedActions` to issue detail responses and made the client use it for workflow controls.
- [x] Full API suite passed: 31 tests against a temporary MongoDB `rs0` replica set.
- [ ] Browser visual verification and screenshots remain unavailable because no browser runtime is installed.

## Smart administration and accountability task

- [x] Added admin-only aggregation endpoints for overview metrics, date-bounded trends, median resolution time, reopen counts, and generated operational insights.
- [x] Added tenant-scoped cursor-paginated operational queue with priority, status, category, zone, assignee, and date filters; queue rows include due/overdue, assignment, progress, and responsible-person fields.
- [x] Added staff workload aggregation with active, completed, overdue, pending-verification, and latest activity values.
- [x] Added justified queue indexes for assignee/status, due/status, and newest tenant issue pagination.
- [x] Enhanced the existing admin dashboard with live metrics, empty-state handling, date controls, category/time visualizations, insights, workload, and queue entry point.
- [x] Added real-MongoDB administration tests for metric accuracy, empty ranges, overdue logic, workload, queue filtering, and community isolation.
- [ ] Browser screenshots, visual responsive review, and production-sized `explain('executionStats')` benchmarking remain pending; no browser runtime or realistic production dataset is available in this environment.
