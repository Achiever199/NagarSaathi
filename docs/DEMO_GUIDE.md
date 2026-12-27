# Demo guide

Run `pnpm db:seed` locally with `DEMO_ADMIN_PASSWORD`, `DEMO_STAFF_PASSWORD`, and `DEMO_MEMBER_PASSWORD` supplied in the shell. The seed is idempotent and never prints password values. Accounts default to `admin.demo@nagarsathi.local`, `staff.demo@nagarsathi.local`, and `member.demo@nagarsathi.local` unless email variables override them.

Demo sequence:

1. Sign in as the member and report a common-area issue with a photograph.
2. Sign in as the administrator, accept it, assign the staff member, and set priority.
3. Sign in as staff, start work, and submit a resolution note plus AFTER photograph.
4. Return as administrator and verify the resolution.
5. Return as the member and confirm the fix.

These are development demo accounts only. Never reuse them in production. No screenshots are included because release documentation must contain screenshots captured from the actual running application, and no browser capture was available in this environment.
