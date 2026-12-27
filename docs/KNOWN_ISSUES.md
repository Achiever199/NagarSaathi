# Known issues and verification gaps

1. Replace the in-process rate limiter with a shared store or edge/API gateway limiter before running multiple API replicas.
2. Add a Playwright project and run member, staff, and administrator journeys at mobile, tablet, and desktop viewports.
3. Add axe-based accessibility checks plus keyboard and focus-order review.
4. Add a realistic seed generator, MongoDB execution-stat checks, and repeatable load tests with recorded p95/error-rate thresholds.
5. Define and execute MongoDB backup/restore, replica failover, and private-media recovery procedures.
6. Add external email failure integration tests and decide whether durable asynchronous email/notification workers are required.
7. Configure a production secrets manager, TLS termination, log retention/redaction policy, and centralized monitoring.

Analytics has no API yet; its authorization was verified as a non-existent route returning 404, not as a feature. Docker runtime verification was also unavailable in this environment.
