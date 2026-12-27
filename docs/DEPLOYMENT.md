# Deployment

## Topology

Deploy `apps/web` to Vercel or equivalent and `apps/api` as an always-on Node.js service. Use MongoDB Atlas with a replica-set-capable cluster. The current media adapter stores private image bytes in MongoDB; it can be operated as a compatible private store, but a Cloudinary adapter is not claimed as implemented.

Build the API with `pnpm --filter @nagarsathi/api build` and run `node apps/api/dist/server.js`. Build the web with `pnpm --filter @nagarsathi/web build` and run `pnpm --filter @nagarsathi/web start`. The provided Dockerfiles are multi-stage production images. The API readiness probe must target `/api/v1/health/ready`.

Copy `.env.production.example` into the hosting secret configuration. Set a real Atlas URI, HTTPS `APP_ORIGINS` and `WEB_BASE_URL`, `TRUST_PROXY`, `EMAIL_ADAPTER=http`, `EMAIL_FROM`, and provider secrets. `COOKIE_DOMAIN` is optional and must be a domain valid for the API; do not set it to an unrelated frontend hostname. Never put secrets in `NEXT_PUBLIC_*` variables.

## Initial administrator

Create a one-time operator-controlled account using a temporary non-production database or the documented seed with explicit secret environment variables. For production, do not use demo defaults: set `SEED_ALLOW_PRODUCTION=true` only for a controlled run, provide `DEMO_*_EMAIL` and strong `DEMO_*_PASSWORD` values through the secret manager, run `pnpm db:seed`, verify the administrator, then unset the override and rotate/remove the temporary secrets. Prefer a dedicated admin provisioning script reviewed by the operator before first launch.

## Backup, restore, migration, deletion

Enable Atlas continuous backups and test point-in-time restore quarterly. For self-managed data, use `mongodump --uri="$MONGODB_URI" --archive=backup.archive --gzip` and restore into an isolated replica set with `mongorestore --uri="$RESTORE_URI" --archive=backup.archive --gzip`. Validate indexes, health, transactions, access controls, and workflow smoke tests before cutover. Apply migrations as reviewed, idempotent scripts with a rollback/backup plan. Process deletion requests through a documented retention review; revoke sessions first and remove/anonymize only the approved tenant/user records.

## Release validation

Use `pnpm typecheck && pnpm lint && pnpm build && pnpm test`. Check health from the deployed network, verify an email through the configured provider, upload and authorize an image, and restart the API to confirm session/database persistence. No deployment is considered complete until these are performed against the target environment.
