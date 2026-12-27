# NagarSathi

NagarSathi is a full-stack community issue-reporting platform for community administrators, staff, and residents. It is not an official government grievance channel and must not be used for emergencies.

## Local development

Prerequisites: Node.js 22+, pnpm 9+, Docker with Compose, or a local MongoDB replica set.

```bash
pnpm install
cp .env.example .env
docker compose up --build
```

The web app is at `http://localhost:3000`; API readiness is at `http://localhost:4000/api/v1/health/ready`. Useful commands are `pnpm dev`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm db:seed`.

## Release documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [API specification](docs/API_SPECIFICATION.md)
- [Security](docs/SECURITY.md)
- [Testing strategy](docs/TESTING_STRATEGY.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Demo guide](docs/DEMO_GUIDE.md)
- [Final release report](FINAL_RELEASE_REPORT.md)

No cloud deployment is claimed by this repository. Production credentials must be supplied by the operator through a secret manager or hosting environment.
