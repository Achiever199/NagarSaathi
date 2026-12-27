# NagarSathi Frontend Interaction Fix Report

Date: 2026-12-27 (Asia/Calcutta)

## Scope

This repair pass investigated the report form in the running Docker application, including category and zone selection, GPS states, review/submit behavior, CSP, browser errors, and responsive interaction at 360, 390, 768, 1024, and 1440 pixels.

## Findings and fixes

### 1. Category and zone selection

The running browser had working native `<select>` controls and loaded the configured categories and zones from the authenticated community endpoint. The source nevertheless silently selected the first category and zone after the community response arrived. That could make a user believe their selection was ignored and could submit an unintended category or zone.

Fixed in `apps/web/app/report/page.tsx`:

- Removed automatic first-option selection.
- Kept an explicit `Choose category` and `Choose zone` state.
- Added loading, empty, and failure messaging.
- Disabled selectors only while loading or when no valid options exist.
- Disabled review until a valid category and zone are selected.
- Preserved server-side community/category/zone validation.
- Corrected the reusable `Select` helper so its presentation-only `label` prop is not spread onto the native select.

### 2. GPS behavior

GPS was not the cause of category/zone interaction failure. The existing GPS implementation correctly handled permission denial and successful coordinates in the browser. The regression suite now fills all required report fields before asserting that GPS remains optional.

### 3. Review and submit

The review dialog opened, Cancel preserved the entered form and selected values, and Confirm submitted through the existing media and issue APIs. Duplicate submission protection remains provided by the existing `uploading` state and server-side idempotency.

### 4. CSP

Production Docker responses serve:

```text
script-src 'self' 'unsafe-inline'
```

There is no `unsafe-eval` in the production CSP. The development-only policy retains `unsafe-eval` for Next.js development tooling. The production browser run hydrated successfully, executed click handlers, and completed the report flow without CSP console errors. CSP was not weakened.

## Evidence

- Before screenshot: [interaction-before-report.png](playwright-screenshots/interaction-before-report.png)
- After screenshot: [desktop-1440-interaction-after-report.png](playwright-screenshots/desktop-1440-interaction-after-report.png)
- Production CSP was checked with `curl -sSI http://localhost:3000/report`.
- Docker web image was rebuilt and the web container was recreated before the final browser run.

## Verification classification

| Check | Result |
| --- | --- |
| Category options loaded from community API | PASS |
| Zone options loaded from community API | PASS |
| Category mouse/select interaction | PASS |
| Zone mouse/select interaction | PASS |
| GPS permission-denied state | PASS |
| GPS success state | PASS |
| Manual-zone fallback without GPS | PASS |
| Review dialog opens | PASS |
| Cancel returns to editable form | PASS |
| Confirm submits real API request | PASS |
| Issue persisted and returned through API | PASS |
| Production CSP excludes `unsafe-eval` | PASS |
| Browser console errors during clean flow | PASS: none |
| Failed application requests during clean flow | PASS: none; expected Next.js RSC prefetch cancellations were excluded |
| Empty category/zone response rendering | NOT TESTED against a live empty community |
| External browser geolocation hardware | NOT TESTED; deterministic permission and success states were tested |

## Remaining issues

- Repeated submissions using one demo account can receive the API's intended `429 Too many requests` response. This was observed during the five-viewport write test and is documented rather than bypassed. A clean rerun after the rate-limit window passed.
- The project Playwright web-server configuration references `pnpm`; this environment did not expose a standalone `pnpm` binary, so tests were run against the already-running Docker stack with `PLAYWRIGHT_BASE_URL=http://localhost:3000`.
