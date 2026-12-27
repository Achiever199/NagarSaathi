# India Location Search Implementation

## Status

Implemented with a backend-only provider abstraction. External provider delivery is **NOT TESTED** in this environment because no Mappls or Google key is configured.

## Provider configuration

```env
GEOCODING_PROVIDER=mappls
MAPPLS_API_KEY=...
GOOGLE_MAPS_API_KEY=...
```

`mappls` is the India-first default. The implementation uses Mappls' documented search endpoint (`atlas.mapmyindia.com/api/places/search/json`) and reverse-geocode endpoint (`apis.mapmyindia.com/advancedmaps/v1/{key}/rev_geocode`). Google is optional and uses the documented Geocoding JSON endpoint with `components=country:IN`.

Keys remain on the API server and are never exposed to browser JavaScript, public Next.js environment variables, issue responses, or logs. Configure provider-side restrictions, quotas, billing, and attribution according to current provider terms. Costs depend on the provider account and current pricing.

## API

Authenticated endpoints:

- `GET /api/v1/location/search?q=...`
- `GET /api/v1/location/reverse?lat=...&lng=...`
- `POST /api/v1/location/details` with `{ "lat": number, "lng": number }`

Results normalize to `formattedAddress`, structured address components, `latitude`, `longitude`, `provider`, and optional precision. Search is India-restricted. Results are cached in process for five minutes, location routes are rate limited, and provider calls time out after eight seconds.

Without a provider key, search returns an empty result set and reverse geocoding returns `result: null`; manual community-zone reporting remains available. Provider failures return a safe 503 response.

## Storage and authorization

New issue locations may contain valid coordinates, accuracy, and structured address. Existing records without structured components remain readable. Exact location is returned only through the existing authorized issue-detail path; it is not included in community summaries or feeds.

Communities may optionally define `serviceArea` as a bounding box (`minLat`, `maxLat`, `minLng`, `maxLng`). Exact locations outside it are rejected with `LOCATION_OUTSIDE_COMMUNITY`. Communities without a configured boundary do not receive a fabricated boundary decision.

## Frontend and limitations

The report form provides India-wide search, selectable suggestions, `Use Current Location`, backend reverse geocoding, editable detected addresses, clear/retry/error states, and separate exact-location and service-zone concepts. Provider adapters omit unavailable components and never invent a house number, street, PIN, or landmark. A reverse geocoder may return the nearest address, so users can correct it before submitting.

## Verification

| Check | Result |
| --- | --- |
| API typecheck and production build | PASS |
| Web typecheck and production build | PASS |
| Full API regression suite on dedicated MongoDB database | PASS: 9 files, 40 tests |
| Location provider/integration tests | PASS: 4 tests |
| Browser address search/reverse flow | PASS: 5/5 viewports |
| Browser GPS permission/success flow | PASS: 10/10 tests across five viewports |
| Real issue submission with existing API/MongoDB persistence | PASS: 1/1 |
| Docker API/web image rebuild | PASS |
| Docker web/API/Mailpit health | PASS; HTTP 200 |
| Real Mappls or Google request with production credentials | NOT TESTED |

Real external provider requests remain **NOT TESTED** until a real key is configured. The browser provider responses were deterministic mocked responses; they verify UI, normalization contract, and payload flow, not provider account availability or billing/quota behavior.
