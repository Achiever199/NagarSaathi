# Issue reporting and media

Issue creation is tenant-scoped at `/api/v1/communities/{communityId}/issues`. A community’s seeded `zones` and `categories` are read from MongoDB and validated on the server. `PRIVATE_PREMISES` always becomes `ADMIN_ONLY`; common-area reports default to community-visible and may be explicitly admin-only.

Issue creation accepts a required `clientRequestId`. The server hashes the complete normalized request content, including media IDs and visibility. Reusing the same ID with the same content returns the original issue; changing content returns `409` and does not create another issue.

Images are uploaded as authenticated multipart requests, capped at 3 MB, validated by Sharp’s detected format, rotated and re-encoded as JPEG without metadata, and stored as private MongoDB bytes. Media is attachable once, only by its uploader and only within the same community. Retrieval requires an active membership and issue visibility authorization, always uses `Cache-Control: no-store`, and never exposes a static URL. Unattached media is TTL-cleaned after 24 hours and also cleaned at API startup/daily.

Lists use cursor pagination and server-side status/category/zone/mine/assigned filters. Similar suggestions are limited to five open, community-visible issues in the same community, zone, and category. Reporters hidden with `hideReporterName` serialize as `{name: "Reporter"}` without their user ID for other members, including event history and notifications. The owner and administrators retain the real identity.
