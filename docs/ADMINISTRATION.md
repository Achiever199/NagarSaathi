# Administration and accountability

The administrator overview is calculated from MongoDB; it does not use static dashboard values.

## Metric definitions

- `totalSubmitted`: issues whose `createdAt` is inside the selected UTC date range, regardless of current status.
- `open`: selected-range issues in `SUBMITTED`, `ACCEPTED`, `ASSIGNED`, `IN_PROGRESS`, or `PENDING_VERIFICATION`.
- `resolved`: issues with `status=RESOLVED` and `resolvedAt` inside the selected range.
- `overdue`: current issues in an active status with `dueAt` before the current server time.
- `medianResolutionHours`: median of `resolvedAt - createdAt` for resolved issues in the selected range. Empty input returns `null`.
- `reopened`: issue count with `reopenCount > 0` and the total reopen count in the selected range.
- Trends group report creation or resolution by UTC calendar day.

The default range is all time. `from` is inclusive and `to` is exclusive for API calculations; the dashboard date controls send an end-of-day UTC `to` value. Queue pagination is newest-first by `createdAt` and `_id` cursor.

All admin endpoints require an active administrator membership and include `communityId` in every database match. Historical accountability remains in immutable `Event` documents; the dashboard never edits events.
