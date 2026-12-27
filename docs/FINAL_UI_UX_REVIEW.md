# Final NagarSathi UI/UX Review

Date: 2026-12-24

## Verification boundary

The Next.js application was started with the real project command and returned live HTML from `http://127.0.0.1:3000`. The final smoke check returned HTTP 200 for `/`, `/about`, `/how-it-works`, `/login`, `/register`, `/dashboard`, `/issues`, `/report`, and `/members`. A transient Next.js hot-reload manifest error produced one initial 500 for `/` immediately after replacing a shared module; the subsequent fresh request returned 200 after recompilation.

No browser executable, `agent-browser`, Chromium, Chrome, or Playwright runner was available. Therefore no rendered visual inspection, screenshot capture, responsive viewport sweep, keyboard journey, or automated accessibility audit was performed. This report does not claim those checks passed. The findings below are source-proven usability/accessibility findings plus the live-route check; visual-only judgements remain unresolved.

## Ranked findings and disposition

| Rank | Finding | Evidence | Disposition |
| --- | --- | --- | --- |
| 1 | The administrator Members page had an `Invite member` button with no action. | `apps/web/app/members/page.tsx` rendered a button without a handler. | Fixed: added an authenticated email-invite form using the existing API endpoint. |
| 2 | The mobile sidebar had no backdrop, so the underlying workspace remained visually and interaction-wise exposed while navigation was open. | `AppShell` had a drawer but no overlay. | Fixed: added a dismissible mobile backdrop and constrained drawer width. |
| 3 | Global action controls did not guarantee a comfortable touch target. | Shared `.btn-primary`, `.btn-secondary`, and `.field` styles lacked a minimum height. | Fixed: shared controls now use `min-height: 44px`. |
| 4 | Flex children containing long issue titles or identifiers could force narrow layouts to overflow. | Shared cards/fields did not consistently set `min-width: 0`; long issue content is user-controlled. | Fixed: shared cards and fields are shrink-safe; global text wraps long tokens. |
| 5 | Connection recovery reloaded the entire page instead of retrying the health request in place. | `ConnectionStatus` used `window.location.reload()`. | Fixed: retry now re-runs the readiness request and exposes status through ARIA. |
| 6 | Status labels were duplicated and locally styled in issue surfaces. | Community feed and issue list had separate status text/pill logic. | Fixed: migrated those surfaces to shared `StatusBadge`. |
| 7 | Community feed loading, error, and empty states were bespoke and inconsistent with issue lists. | Inline card/text branches in `community-feed.tsx`. | Fixed: migrated to shared `Skeleton`, `ErrorState`, and `EmptyState`. |
| 8 | Issue-list status filtering had no accessible label. | The select had a value/onChange but no label or aria-label. | Fixed: added `aria-label="Filter issues by status"`. |
| 9 | The application had no document title or description for the actual product. | Root layout contained only `<html>` and `<body>`. | Fixed: added Next metadata. |
| 10 | The issue detail mutation error used a browser `alert()`, which is disruptive and inconsistent with the product UI. | `issues/[issueId]/page.tsx` originally called `alert()` in transition `onError`. | Fixed: transition failures now render an inline alert region. |
| 11 | The admin queue uses a 760px minimum-width table on narrow screens. | `admin-queue.tsx` used `min-w-[760px]` inside horizontal overflow. | Fixed: desktop retains the table; narrow screens use accessible issue cards with open-issue actions. |
| 12 | The issue-detail comment form was a dense horizontal flex row on mobile. | Comment form used a single-row flex layout with an input and icon button. | Fixed: stacks on mobile, keeps a full-width touch target, labels the input, and preserves a compact desktop row. |
| 13 | Report submission relied on native `window.confirm()`. | `report/page.tsx` called `window.confirm` before upload/submission. | Fixed: added a focus-managed, Escape-aware confirmation dialog with cancel, confirm, loading, and inline error states. |
| 14 | Report image previews created object URLs directly during render without explicit cleanup. | `report/page.tsx` called `URL.createObjectURL(file)` in the JSX map. | Fixed: added a cleanup-aware preview helper/hook and a lifecycle unit test for multiple files. |
| 15 | The issue detail action panel could present reopening before client-side eligibility was known. | `ActionPanel` previously added reopen for every `RESOLVED` issue. | Fixed: full issue responses now expose sanitized `allowedActions`, derived from server workflow rules; the server remains authoritative. |

## Screenshots

None were captured. The viewport-audit requirement was attempted, but no supported browser runtime was installed. No screenshot evidence is claimed.

## Checks executed

- Live Next.js dev server: started successfully with elevated localhost bind permission.
- Live route HTTP checks: PASS for eight public/protected route shells listed above.
- Workspace TypeScript checks: PASS.
- Workspace lint/type-based lint scripts: PASS.
- Next.js production build: PASS; 21 routes generated.
- Full `pnpm test`: NOT PASSING in this environment. All 31 API tests were skipped after MongoDB connection setup failed with `MongooseServerSelectionError: connect EPERM 127.0.0.1:27018`. Web and contracts test scripts completed.
- Browser viewport sweep: NOT EXECUTED; no browser runtime.
- Screenshot before/after evidence: NOT EXECUTED; no browser runtime.
- Automated accessibility audit: NOT EXECUTED; no browser runtime.
- Focused media-preview lifecycle test: PASS (`apps/api/node_modules/.bin/vitest run apps/web/lib/media-preview.test.ts --environment node`).
- Workflow and issue integration tests: PASS, 16 tests against a temporary MongoDB `rs0` replica set.
- Complete API integration suite: PASS, 31 tests against a temporary MongoDB `rs0` replica set.

## Remaining issues

The five previously unresolved source-proven findings are implemented. Rendered visual verification remains outstanding: the next required step is to run the app with Chromium/Playwright and audit authenticated member, staff, and admin routes at 320/360/390/768/1024/1440/1920px, including real seeded rows, mobile navigation, admin queue cards, report confirmation, and issue-detail actions.
