# NagarSathi Redesign Plan

## Direction authority

The user-provided direction is the authority: a warm, trustworthy, premium civic technology interface using deep forest green, warm ivory, soft sage, restrained terracotta, refined editorial typography, and intentional whitespace. Existing product behavior remains authoritative for authentication, authorization, tenant isolation, workflow, media, notifications, and analytics.

## Work sequence

1. Audit — completed in `UI_UX_AUDIT.md`.
2. System foundation — tokens, type stacks, focus/reduced-motion behavior, and shared state/action primitives.
3. Public experience — landing, about, how-it-works, login, registration.
4. Member experience — shell, dashboard, reporting, feed, reports, issue detail, notifications, profile.
5. Admin experience — overview, queue, workload, member management, accountability surfaces.
6. Staff experience — assigned work, task detail, evidence and progress actions.
7. Responsive and accessibility review — 320/360/390/768/1024/1440/1920 source and browser checks.
8. Verification — typecheck, lint, build, existing tests, then browser screenshots and interaction checks when tooling is available.

## Current pass

The system foundation, public landing experience, authenticated shell, dashboard foundation, community feed, issue list, authentication form, audit, and documentation have been refreshed. Existing pages that still contain older inline slate/teal treatments should be migrated to the shared primitives in the next pass.

## Constraints

- No mock data or fake metrics.
- No API or authorization changes for presentation work.
- No new third-party UI library or icon family.
- No browser screenshots are claimed until a browser runtime is available.
