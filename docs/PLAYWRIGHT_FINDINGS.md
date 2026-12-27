# Playwright Findings and Fixes

Date: 2026-12-24

## Fixed findings

1. **Development CSP prevented hydration.** Next development scripts were blocked by `script-src`; auth forms could fall back to a native GET. `unsafe-eval` is now development-only, and auth buttons remain disabled until hydration.
2. **Axe contrast violations.** Tailwind’s muted/terra tokens still held old low-contrast values. Shared tokens, homepage hero text, and slate metadata colors now meet the tested contrast checks.
3. **Breakpoint-aware drawer test.** At 1024px the persistent desktop sidebar is intentional; the test now verifies that instead of looking for a mobile control.
4. **Ambiguous navigation locators.** Mobile and sidebar links are scoped to named navigation regions.
5. **Seed credential mismatch.** The QA procedure resets only the disposable QA database before generating process-only demo credentials.

## Coverage added

- `playwright.config.ts` with Chromium projects at 360, 390, 768, 1024, and 1440px.
- `tests/e2e/nagarsathi.spec.ts` covering public routes, axe, overflow, auth, report confirmation, comments, role surfaces, drawer behavior, and malformed-tenant isolation.
- Root command: `pnpm test:e2e`.
- `@axe-core/playwright` installed as a workspace dev dependency.

## Remaining findings

- The suite does not yet drive the full assignment/evidence/verification/confirmation workflow through UI controls.
- A second community fixture is required for a true browser cross-community journey.
- Keyboard-only interaction and authenticated desktop axe checks remain to be run in a stable clean service session.
- Development Fast Refresh can emit transient resource errors while source files are changing; production-build browser verification should be a separate release gate.
