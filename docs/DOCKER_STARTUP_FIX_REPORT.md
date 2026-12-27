# NagarSathi Docker Startup Fix Report

Date: 2026-12-26 (Asia/Calcutta)

## Root cause

The MongoDB container exited with code 1 because `mongo:8.0` resolved to MongoDB 8.0.40, which refuses to start on the host kernel used by Docker. The container log reported:

```text
MongoDB cannot start: Linux kernel versions 6.19.0 through 7.0.13 have a known incompatibility with this version of MongoDB.
```

This is the MongoDB `SERVER-121912` kernel/TCMalloc compatibility check. It was not caused by a port conflict, volume permissions, disk exhaustion, or insufficient memory.

MongoDB's release notes identify MongoDB 7.0.x as supported on this kernel range. The existing `nagarsathi_mongo_data` volume was inspected read-only and contained no MongoDB data files, so selecting the supported 7.0 image did not require a data migration or destructive recovery operation.

## Diagnostics

Commands executed included:

```bash
docker compose ps -a
docker compose logs --no-color --tail=200 mongo
docker inspect nagarsathi-mongo-1
docker volume inspect nagarsathi_mongo_data
docker system df
df -h
free -h
ps -ef | rg '[m]ongod|[m]ongosh'
docker run --rm -v nagarsathi_mongo_data:/data:ro alpine sh -c 'ls -la /data'
```

Relevant findings:

- MongoDB exit code: `1`.
- MongoDB `OOMKilled`: `false`.
- Volume: `nagarsathi_mongo_data`, mounted read/write at `/data/db`.
- Volume contents: no MongoDB data files were present.
- Root filesystem: 182 GB available, 60% used.
- Available memory: approximately 1.6 GiB.
- MongoDB logs contained the explicit kernel incompatibility message.
- A separate host `mongod` process existed, but MongoDB had no host port mapping in Compose; it was not the cause of the container exit.

## Fix implemented

### MongoDB image compatibility

In `docker-compose.yml`:

- Changed `mongo` from `mongo:8.0` to `mongo:7.0`.
- Changed `mongo-init` from `mongo:8.0` to `mongo:7.0`.
- Preserved `rs0`, `mongo_data`, the internal `mongo:27017` address, and the API connection string.
- Preserved the idempotent replica-set initialization script.

### API/web runtime dependencies

After MongoDB was fixed, the API exposed a second existing Docker image issue:

```text
Error: Cannot find module 'cors'
```

The production stages copied only the workspace root `node_modules`; pnpm package dependencies were linked under each workspace package. The Dockerfiles now also copy:

- `apps/api/node_modules` into the API runtime image.
- `apps/web/node_modules` into the web runtime image.

No application code, security configuration, database volume, or API connection string was changed.

## Verification results

### PASS

- `docker compose config --quiet`
- MongoDB image pull for `mongo:7.0`
- MongoDB container startup
- MongoDB healthcheck
- Replica-set initialization
- Replica-set primary election
- API image rebuild
- Web image rebuild
- API container startup
- API container healthcheck
- API readiness endpoint:

  ```json
  {"data":{"status":"ok","service":"api","database":"connected","replicaSet":"primary"}}
  ```

- Mailpit container healthcheck
- Mailpit HTTP endpoint: `http://localhost:8025` returned HTTP 200
- Web container verification on temporary host port 3001 returned HTTP 200

Replica-set evidence from `mongosh` showed:

```text
setName: rs0
isWritablePrimary: true
primary: mongo:27017
```

Final healthy services:

| Service | Result |
| --- | --- |
| MongoDB | healthy |
| mongo-init | exited 0 after successful initialization |
| API | healthy |
| Mailpit | healthy |
| Web image | built successfully; container port binding blocked |

## Remaining blocker

The requested host port `3000` is already occupied by an existing, unresponsive local Next.js process:

```text
PID: 562331
Process: next-server (v15.5.31)
Working directory: /home/akash/Downloads/FINAL_PRO_RES_27/NagarSathi/apps/web
```

The Docker web container therefore remains in `Created` state because Docker cannot bind `0.0.0.0:3000`. A temporary container using host port 3001 served the rebuilt frontend successfully, but `http://localhost:3000` itself timed out because of the pre-existing process.

I did not terminate an unrelated/user-owned process. To complete the standard port-3000 verification, stop or restart that stale process, then run:

```bash
docker compose up -d web
docker compose ps -a
curl -i http://localhost:3000
```

No Docker permissions blocked the diagnosis or fix. No Docker volume was deleted, no `docker compose down -v` was run, and no recursive permission changes were applied.

## Files changed

- `docker-compose.yml`
- `apps/api/Dockerfile`
- `apps/web/Dockerfile`
- `docs/DOCKER_STARTUP_FIX_REPORT.md`

Reference: [MongoDB 8.0 release notes](https://www.mongodb.com/docs/v8.0/release-notes/8.0/) and [SERVER-121912](https://jira.mongodb.org/browse/SERVER-121912).
