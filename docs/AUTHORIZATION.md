# Authentication and authorization

The auth implementation follows the v3 PRD supplied with the project. Passwords use Argon2id. Sessions are 32-byte opaque random values delivered in an `HttpOnly`, `SameSite=Lax` cookie; only their SHA-256 hashes are stored. Sessions enforce a seven-day idle expiry and a 30-day absolute expiry. Logout and password reset delete session records.

Verification and reset links are intentionally non-consuming GETs. The frontend displays a confirmation page, and only the explicit POST to `/api/v1/auth/verify` or `/api/v1/auth/reset` consumes the token.

Every tenant route loads the current membership from MongoDB on every request. Removed or inactive memberships receive 404 for tenant resources. Role checks are enforced by Express middleware. All tenant queries include `communityId`. Admin membership changes run in MongoDB transactions, increment `membershipVersion`, and reject removal or demotion of the last active administrator.

Email delivery is an adapter. Development defaults to the console adapter; Compose can use Mailpit with `EMAIL_ADAPTER=mailpit` and exposes its UI at `http://localhost:8025`.

Implemented endpoints include registration, verification, login, logout, forgot/reset, `/me`, memberships, invite creation/redemption, member listing, and transactional member role/status changes. Issue-level staff assignment authorization will be added with the issue model in the next feature step.
