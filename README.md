# NagarSathi

**Report it. Track it. Prove it got fixed.**

[**Open the live app**](https://nagar-saathi-topaz.vercel.app) · [API health](https://nagarsathi-api.onrender.com/api/v1/health/ready) · [Source code](https://github.com/Achiever199/NagarSaathi)

A community issue-reporting platform where a complaint is closed only after proof of work and verification.

| Link | URL |
|---|---|
| Live app | [nagar-saathi-topaz.vercel.app](https://nagar-saathi-topaz.vercel.app) |
| API health check | [nagarsathi-api.onrender.com/api/v1/health/ready](https://nagarsathi-api.onrender.com/api/v1/health/ready) |
| Source code | [github.com/Achiever199/NagarSaathi](https://github.com/Achiever199/NagarSaathi) |

> The API runs on a free tier and sleeps when idle, so the first request can take about a minute.
> NagarSathi is not an official government grievance channel. Do not use it for emergencies.

## Screenshots

### Resident: report an issue
![Resident report form](screenshots/resident.png)

### Staff: assigned tasks
![Staff task list](screenshots/staff.png)

### Administrator: priority queue
![Administrator priority queue](screenshots/admin.png)

## The problem

Local complaints are often marked "done" without being fixed. NagarSathi records each step and lets the resident confirm or reopen the work.

## Workflow

```mermaid
flowchart LR
  A[Resident reports with photo] --> B[Admin sets priority and assigns]
  B --> C[Staff adds photo, location and note]
  C --> D[Admin verifies]
  D --> E[Resident confirms and rates]
  D -. not fixed .-> F[Reopen]
  F --> B
```

## Features

**Resident**
- Report with a live or uploaded photo, with optional GPS location
- See before and after photos
- Confirm or reopen a fix, and rate it from 1 to 5 stars
- Call the assigned staff member after verifying by email code

**Staff**
- Task list of assigned issues
- Proof of work: photo, device location and note
- "Email verified" badge for a saved mobile number (the code verifies the account email, not the phone)

**Administrator**
- Set priority, assign and verify
- Overdue issues escalated in red
- Map of open issues (needs GPS) and staff performance table

## Tech stack

| Layer | Technology |
|---|---|
| Web | Next.js 15, React 19, TypeScript, Tailwind CSS |
| API | Node.js, Express, TypeScript |
| Database | MongoDB with Mongoose |
| Hosting | Vercel (web), Render (API), MongoDB Atlas |
| Local setup | Docker Compose, pnpm workspace |

## Architecture

```mermaid
flowchart LR
  U[Browser] --> W[Next.js on Vercel]
  W -- /api proxy --> S[Express API on Render]
  S --> M[(MongoDB Atlas)]
```

## Run locally

Needs Docker with Compose.

```bash
git clone https://github.com/Achiever199/NagarSaathi.git
cd NagarSaathi
docker compose up -d --build
```

Create demo accounts, choosing your own password (10+ characters):

```bash
docker compose exec -e DEMO_ADMIN_PASSWORD=<password> -e DEMO_STAFF_PASSWORD=<password> -e DEMO_MEMBER_PASSWORD=<password> api node apps/api/dist/seed.js
```

| Service | URL |
|---|---|
| Web | [localhost:3000](http://localhost:3000) |
| API health | [localhost:4000/api/v1/health/ready](http://localhost:4000/api/v1/health/ready) |
| Test email inbox | [localhost:8025](http://localhost:8025) |

Accounts: `member.demo@`, `staff.demo@` and `admin.demo@nagarsathi.local`.

## Current limitations

- One community per demo setup
- The hosted demo writes email codes to server logs instead of sending mail
- An uploaded photo can be old, and device location can be faked, so an admin still has to verify
- The newer features (email codes, ratings, escalation) do not yet have dedicated automated tests

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API specification](docs/API_SPECIFICATION.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [Security](docs/SECURITY.md)
- [Deployment](docs/DEPLOYMENT.md)

## Author

Akash Sikarwar ([@Achiever199](https://github.com/Achiever199))
