# GPS, Address Search and Location Troubleshooting

GPS is optional for issue reports. A resident can always select a configured community zone manually and submit without coordinates.

## Browser flow

The report form maps the browser Geolocation API through backend reverse geocoding into the optional API payload:

```text
navigator.geolocation
  -> locating/success/error UI state
  -> authenticated reverse-geocoding request
  -> { lat, lng, accuracyM, address }
  -> POST issue.location
  -> MongoDB Issue.location
```

The frontend distinguishes:

- Getting current location.
- Location obtained.
- Permission denied.
- Position unavailable.
- Request timed out.
- Unsupported browser.
- Insecure browser context.

Use HTTPS or `localhost`. Browsers generally block geolocation on insecure non-local origins. If permission was denied, enable the site permission and choose **Retry location**. If reverse geocoding cannot resolve an address, the valid coordinates remain available and the address can be entered or searched manually. If a device has no fix, use the manual zone and location-note fields.

## Address search

The report form searches through `/api/v1/location/search?q=...`. Provider keys stay on the API server. Search is restricted to India and supports cities, localities, villages, streets, landmarks, and PIN-code queries when the configured provider has matching data. See [INDIA_LOCATION_SEARCH_IMPLEMENTATION.md](INDIA_LOCATION_SEARCH_IMPLEMENTATION.md) for provider setup.

## Payload rules

Latitude must be between -90 and 90. Longitude must be between -180 and 180. `accuracyM` is optional and must be non-negative. Invalid coordinates are rejected with a clear validation response. Coordinates are only returned to the reporter, assigned staff, or community administrators according to existing authorization rules.

## Deterministic testing

Playwright tests mock `navigator.geolocation.getCurrentPosition` for permission-denied and successful-coordinate scenarios. Manual verification should also be performed in a secure browser context with location permission enabled.

## Common symptoms

| Symptom | Action |
| --- | --- |
| Permission denied | Enable location for the site and retry, or select a zone manually. |
| Location unavailable | Check device location services and network, or use manual zone selection. |
| Timeout | Retry outdoors/near a window, or continue without GPS. |
| Coordinates rejected | Check numeric ordering: latitude first, longitude second. |
| Issue cannot submit | Check required title, description, category, zone, authentication, and API readiness; GPS itself is not required. |
