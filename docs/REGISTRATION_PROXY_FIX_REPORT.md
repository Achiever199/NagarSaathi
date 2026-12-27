# NagarSathi Registration Proxy Fix Report

Date: 2026-12-26 (Asia/Calcutta)

## Root cause

The frontend used a Next.js rewrite in `apps/web/next.config.ts`:

```ts
destination: `${process.env.API_INTERNAL_URL || 'http://localhost:4000'}/api/:path*`
```

Next.js evaluated that rewrite while creating the production build. The frontend Docker image was built without the runtime Compose environment variable, so the generated production server retained the fallback target `http://localhost:4000`. Inside the web container, that address points back to the web container rather than the API container, causing:

```text
Failed to proxy http://localhost:4000/api/v1/auth/register
Failed to proxy http://localhost:4000/api/v1/auth/login
```

Compose already supplied the correct value, `API_INTERNAL_URL=http://api:4000`; the build-time rewrite prevented the runtime value from being used.

## Fix implemented

- Removed the build-time API rewrite from `apps/web/next.config.ts`.
- Added a runtime Next.js route handler at `apps/web/app/api/[...path]/route.ts`.
- The route reads `process.env.API_INTERNAL_URL` for every server-side request.
- It forwards GET, HEAD, OPTIONS, POST, PUT, PATCH, and DELETE requests to the API service.
- It preserves request cookies, origin, content type, user-agent, and other relevant headers.
- It forwards upstream response status, body, response headers, and multiple `Set-Cookie` headers.
- It returns sanitized 502/503 responses for proxy failures without exposing the internal API URL.
- No `NEXT_PUBLIC_*` API URL was introduced.
- `docker-compose.yml` already had and continues to use:

  ```yaml
  API_INTERNAL_URL: "http://api:4000"
  ```

## Regression coverage

Added `tests/e2e/api-proxy.spec.ts`, covering:

- Health forwarding through the web server.
- Registration forwarding and accepted response.
- Login forwarding and API error response handling.
- No internal API URL response header exposure.

## Verification performed

### Build and static checks

- Web production build: PASS.
- Web TypeScript check: PASS.
- Web lint (`pnpm --filter @nagarsathi/web lint`): PASS.
- Frontend Docker image rebuild: PASS.

### Docker checks

Inside the rebuilt web container:

- `API_INTERNAL_URL=http://api:4000`: PASS.
- Docker DNS lookup for `api`: PASS (`172.18.0.4`).
- `fetch('http://api:4000/api/v1/health/ready')`: PASS, HTTP 200.
- Search of `.next/server` for `localhost:4000`: no matches.
- Web container at `http://localhost:3000`: running.

### Real registration and login

Requests were executed against the running Compose frontend at `http://localhost:3000`:

- Registration: PASS, HTTP 202 with `{ "data": { "accepted": true } }`.
- Login using the explicitly seeded development member account: PASS, HTTP 200.
- Login response included an `HttpOnly` `nagarsathi_session` cookie: PASS.
- Authenticated `/api/v1/auth/me` through the web proxy: PASS, HTTP 200.
- Web container log scan for `ECONNREFUSED` and `localhost:4000`: no matches.

### Playwright regression

Command:

```bash
node_modules/.bin/playwright test tests/e2e/api-proxy.spec.ts --project=desktop-1440
```

Result: **2 passed**.

## Final container state

| Container | Result |
| --- | --- |
| `nagarsathi-mongo-1` | Up, healthy |
| `nagarsathi-mongo-init-1` | Exited 0 after replica-set initialization |
| `nagarsathi-api-1` | Up, healthy |
| `nagarsathi-mailpit-1` | Up, healthy |
| `nagarsathi-web-1` | Up, serving port 3000 |

## Files changed

- `apps/web/next.config.ts`
- `apps/web/app/api/[...path]/route.ts`
- `tests/e2e/api-proxy.spec.ts`
- `docs/REGISTRATION_PROXY_FIX_REPORT.md`

No authentication, session, CORS, CSRF, authorization, API route, or database architecture was changed.
