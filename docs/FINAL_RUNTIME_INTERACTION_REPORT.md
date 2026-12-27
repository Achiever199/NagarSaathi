# NagarSathi Final Runtime Interaction Report

Date: 2026-12-27  
Environment: Docker Compose development deployment, Chromium 1.66.1, Next.js production server

## Executive result

The deployed frontend was rebuilt and recreated. Public runtime checks pass, the API is ready, the favicon returns HTTP 200, and the production CSP remains free of `unsafe-eval`. The reported category and zone controls are native selects and are functional when the community configuration has loaded; the review action is correctly disabled until the required fields are complete.

The complete authenticated report submission could not be rerun in this environment because `DEMO_MEMBER_PASSWORD`, `DEMO_ADMIN_PASSWORD`, and `DEMO_STAFF_PASSWORD` are unset both in the host shell and in the API container. Existing authenticated suites therefore skipped rather than using invented credentials. This is the only release-critical blocker recorded by this run.

## Root-cause findings

### Review and submit

The button was not unresponsive. It is intentionally disabled until title, description, category, zone, community data and other validation conditions are satisfied. In the real Chromium diagnostic, after the community loaded, the button was enabled by selecting a category and zone and entering valid report content. The confirmation dialog is implemented in React with Cancel, Confirm, loading, error and Escape handling; no `window.confirm()` call remains in the report page.

### Category and community zone selectors

The controls are native, labelled `<select>` elements. The deployed page exposed 9 category options and 4 zone options after the community query completed. Real Chromium selected `OTHER` and `main` successfully. The loading and empty states deliberately keep the controls disabled when community configuration is unavailable, preventing invalid submissions.

### Location and GPS

The location picker uses the authenticated backend location endpoints rather than exposing provider keys in browser JavaScript. Search and reverse geocoding have deterministic Playwright mocks for repeatable tests. The actual provider requires the configured Mappls or Google credentials; those credentials were not available for this run, so live-provider calls are not claimed as tested. GPS remains optional and the manual community zone path remains usable when permission is denied or a provider is unavailable.

### CSP and `eval`

The response from the running production web container is:

```text
default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
```

No `unsafe-eval` is present in production. No application source under `apps/web` or `apps/api` calls `eval`, `new Function`, or `Function`.

The generated production bundle contains three guarded `Function(...)` references:

- Next/Webpack runtime global-object fallback (`webpack-*.js`)
- the standard browser polyfill capability test (`polyfills-*.js`)
- a compiled capability check in chunk `771-*.js`

They are fallback/feature-detection code wrapped in `try/catch`, not NagarSathi report event handlers. No source maps were shipped in this build. Chromium hydration completed in the runtime check, category and zone event handling worked, and no console errors were observed. The production policy was not weakened.

## Files changed

- `apps/web/app/icon.svg` — branded NagarSathi application icon source.
- `apps/web/app/favicon.ico` — generated 32×32 ICO served at `/favicon.ico`.
- `tests/e2e/runtime-interaction-public.spec.ts` — reusable deployed-runtime regression checks for favicon, CSP and horizontal overflow across supported viewports.

The report/location implementation and backend location provider changes were already present before this final runtime pass and were not rewritten.

## Verification results

### PASS

| Test | Procedure | Actual result |
|---|---|---|
| Web production build | `docker compose build web` | PASS; Next.js 15.5.31 compiled and generated all pages, including `/icon.svg`. |
| API production build | `docker compose build api` | PASS; `tsc -p tsconfig.build.json` completed successfully. |
| Compose configuration | `docker compose config` | PASS. |
| Frontend availability | `curl http://localhost:3000/` | PASS, HTTP 200. |
| API readiness | `curl http://localhost:4000/api/v1/health/ready` | PASS, HTTP 200. |
| Favicon | `curl http://localhost:3000/favicon.ico` | PASS, HTTP 200, `image/x-icon`; file is a valid ICO. |
| Production CSP | `curl -sSI http://localhost:3000/report` | PASS; CSP contains `script-src 'self' 'unsafe-inline'` and excludes `unsafe-eval`. |
| Public Chromium regression | `PLAYWRIGHT_BASE_URL=http://localhost:3000 node_modules/.bin/playwright test tests/e2e/runtime-interaction-public.spec.ts --project=mobile-360 --project=mobile-390 --project=tablet-768 --project=laptop-1024 --project=desktop-1440` | PASS, 10/10. |
| Web container logs | `docker compose logs --tail=80 web` filtered for proxy/runtime errors | PASS; no `ECONNREFUSED`, unhandled exception or proxy failure found. |
| Type checking | `node_modules/.bin/tsc -p apps/web/tsconfig.json --noEmit`; API build/typecheck | PASS. |

The existing authenticated report suite had previously completed successfully on desktop during the preceding location/report repair pass, including API persistence and the saved screenshot [`desktop-1440-interaction-after-report.png`](playwright-screenshots/desktop-1440-interaction-after-report.png). It was rerun against this rebuilt deployment but could not execute without credentials; see BLOCKED below.

### BLOCKED

| Test | Procedure | Actual result |
|---|---|---|
| Authenticated report flow | `tests/e2e/issue-reporting-repair.spec.ts` across all five projects | 1 test definition per project, all skipped because `DEMO_MEMBER_PASSWORD` is unset. |
| Authenticated location search/GPS | `tests/e2e/location-search.spec.ts` and `tests/e2e/location.spec.ts` across all five projects | 20 total test executions were skipped because demo member credentials are unset. |
| Live Mappls/Google provider | Real provider request | Not run; provider credentials are not available in this environment. Mocked provider coverage exists in the Playwright suite and backend tests. |
| Actual MongoDB persistence from this final browser run | Submit a real authenticated report and query MongoDB | Not run because the authenticated browser journey was blocked before login. |

### FAIL

No reproducible functional failure was observed in the tests that actually executed.

### NOT TESTED

- Admin and staff authenticated flows in this final pass.
- Live external geocoding provider behavior.
- Browser GPS permission success against a physical device.

## Screenshots and evidence

- Before runtime interaction capture: [`runtime-report-before.png`](playwright-screenshots/runtime-report-before.png)
- Existing successful desktop report submission capture: [`desktop-1440-interaction-after-report.png`](playwright-screenshots/desktop-1440-interaction-after-report.png)

## Reproduction commands

```bash
docker compose build web api
docker compose up -d --force-recreate web
curl -i http://localhost:3000/favicon.ico
curl -i http://localhost:4000/api/v1/health/ready

PLAYWRIGHT_BASE_URL=http://localhost:3000 \
  node_modules/.bin/playwright test tests/e2e/runtime-interaction-public.spec.ts \
  --project=mobile-360 --project=mobile-390 --project=tablet-768 \
  --project=laptop-1024 --project=desktop-1440

DEMO_MEMBER_PASSWORD='<locally supplied secret>' \
  PLAYWRIGHT_BASE_URL=http://localhost:3000 \
  node_modules/.bin/playwright test tests/e2e/issue-reporting-repair.spec.ts \
  tests/e2e/location.spec.ts tests/e2e/location-search.spec.ts \
  --project=mobile-360 --project=mobile-390 --project=tablet-768 \
  --project=laptop-1024 --project=desktop-1440
```

The password placeholder is intentionally not committed or printed. Supply it only in the local test environment.

## Remaining action

Provide the configured local demo credentials, then rerun the authenticated suites and verify the submitted issue directly in MongoDB. Until that is done, the complete end-to-end report workflow is not certified by this final deployment pass.
