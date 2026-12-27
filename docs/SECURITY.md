# Security and production controls

- Passwords use Argon2id; sessions use 32-byte random opaque tokens with SHA-256 hashes stored server-side.
- Sessions have seven-day idle and 30-day absolute limits and are revoked on logout, reset, and membership removal.
- `HttpOnly`, `SameSite=Lax`, secure production cookies and strict production origin validation provide the CSRF boundary. Keep API and frontend origins explicit.
- Every protected tenant query checks active membership and scopes by `communityId`; inaccessible resources return 404.
- Private-premises issues, hidden reporter identities, comments, notifications, and media are sanitized server-side.
- Uploads are authenticated, size/type checked, re-encoded with Sharp, and stripped of metadata. No public media URL is exposed.
- Express security headers, CORS allowlisting, no-store API caching, structured redacted request logs, and endpoint throttling are enabled.
- Secrets belong in hosting secret managers. `.env.production` is ignored and `.env.production.example` contains placeholders only.

The application is not represented as production-secure solely by automated tests. Operators must still configure TLS, secret rotation, Atlas network rules, backups, provider monitoring, and incident response.
