# NagarSathi UI/UX Audit

## Scope

This audit covers the existing Next.js application before the redesign requested in the master mission. The review inspected all app routes, the application shell, public/auth screens, issue/reporting surfaces, administration components, shared API/query utilities, Tailwind configuration, and global CSS. The backend and API contracts are treated as existing product infrastructure and are not in scope for visual replacement.

## Current information architecture

### Public and authentication

- `/` — landing page
- `/about` — product and privacy explanation
- `/how-it-works` — reporting and workflow explanation
- `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify`, `/join` — authentication and membership flows

### Authenticated workspace

- `/dashboard` — role-aware overview; administrators also see operations metrics
- `/issues` — community feed/member list, staff tasks, or administrator queue
- `/issues/[issueId]` — issue detail, timeline, actions, and discussion
- `/report` — issue creation with media, location, duplicate suggestions, and hazard warning
- `/my-reports` — reporter history
- `/notifications` — in-app activity
- `/members` — administrator membership management
- `/profile` — account settings
- `/unauthorized`, `/forbidden` — access outcomes

The information architecture is coherent and already maps to the product’s three roles. The main opportunity is to make the hierarchy more legible and give each role a stronger sense of place without changing routes or authorization behavior.

## Findings

### 1. Visual language is functional but not yet distinctive

The current interface uses a generic slate/teal Tailwind palette, Arial, rounded white cards, and repeated `card`, `btn-primary`, and `btn-secondary` utility classes. This is consistent enough to be usable, but it does not yet express a memorable civic product identity. The requested forest, ivory, sage, terracotta, and editorial typography direction is not represented in the current token system.

Observed issues:

- Brand color is still `#0F766E`; no semantic design tokens exist for the new forest palette.
- Body typography is Arial with no display/editorial contrast.
- Public pages and authenticated pages use similar card treatment, so the public story and operational workspace feel interchangeable.
- Status colors are locally hard-coded rather than provided by a reusable status component.
- Several screens compress large JSX trees into single lines, making visual maintenance and accessibility review harder.

### 2. Reuse exists at the shell level, but primitives are missing

`AppShell`, `useAccount`, the API client, and query provider are useful foundations. However, there is no shared component library under `components/ui` despite the shadcn configuration. Inputs, selects, cards, error panels, empty states, loading rows, role labels, and action buttons are repeated inline.

Priority reusable primitives:

- `Button` with primary, secondary, quiet, destructive, and loading states
- `Badge` and semantic `StatusBadge`
- `Field`, `Input`, `Textarea`, and `Select` with descriptions and errors
- `Card` variants for editorial/public and operational surfaces
- `EmptyState`, `ErrorState`, and `Skeleton`
- `Dialog`/confirmation treatment and `Toast`/inline notice
- `Timeline`, `Breadcrumbs`, `Pagination`, and responsive table patterns

The first pass should add primitives without changing API behavior, then migrate the highest-traffic screens to them.

### 3. Public pages need stronger storytelling and trust cues

The landing, about, and how-it-works pages correctly state that NagarSathi is not a government grievance or emergency service. They have useful copy and real product concepts, but the layout is currently a conventional hero plus cards. The redesign should improve editorial rhythm, introduce clearer proof through product mechanics rather than invented testimonials, and make the primary path from “understand” to “create an account” more deliberate.

No fake statistics, testimonials, partner logos, or decorative claims should be added.

### 4. Role experiences are present but visually under-differentiated

The shell changes navigation labels for MEMBER, STAFF, and ADMIN, and the dashboard/issue pages call the correct existing components. The current role distinction is mostly text-based. It would be clearer to use:

- a role-aware page eyebrow and task framing;
- dashboard cards that explain what requires attention;
- a stronger operational queue treatment for administrators;
- a focused task list and evidence action for staff;
- a calm reporting/community surface for members.

These are presentation improvements only; server authorization remains authoritative.

### 5. State handling is uneven

The application already includes several loading and empty states, form errors, success states, and a connection-status component. Coverage is not yet systematic:

- loading states use a mix of plain text and generic animated blocks;
- empty states are inline and not reusable;
- API failures are often rendered as local strings rather than a consistent error panel;
- destructive or consequential actions should share a confirmation pattern;
- status changes and notification actions need a consistent success/error feedback surface;
- error and empty states should preserve the page’s visual hierarchy and provide a next action where possible.

### 6. Accessibility and responsive risks

The application includes several good foundations: semantic links, icon labels on shell controls, visible form labels in the report flow, image alternative text for previews, and responsive grid/sidebar patterns. Risks to address during implementation:

- repeated inline form controls should consistently connect labels, descriptions, and errors with IDs;
- icon-only controls need a complete accessible-name review;
- status pills should not rely on color alone;
- focus-visible styling should be explicit and consistent;
- tables and dense queues need a mobile reading pattern rather than horizontal overflow by default;
- mobile navigation labels are small and should retain adequate hit areas;
- motion must honor `prefers-reduced-motion`;
- contrast must be checked after moving to sage/ivory surfaces and terracotta accents.

Target widths for review are 360px, 390px, 768px, 1024px, 1440px, and 1920px.

### 7. Technical constraints to preserve

- Keep the existing Next.js App Router structure and API client.
- Keep TanStack Query, React Hook Form, Zod, and Lucide usage.
- Do not alter authentication, RBAC, tenant scoping, media authorization, workflow transitions, notifications, or backend contracts.
- Do not add mock data, fake analytics, or client-only business rules.
- Use CSS/system font stacks unless a font asset is already available; visual polish must not depend on a network font request.
- There is no Playwright dependency or known browser runtime in the repository at audit time; browser screenshots will be reported as unavailable unless a runtime is discovered during verification.

## Redesign sequence

1. Establish forest/ivory semantic tokens, typography, focus treatment, reduced-motion behavior, and shared primitives.
2. Refresh public pages and authentication framing.
3. Refresh the application shell and member/reporting surfaces.
4. Refresh administrator overview/queue and staff task surfaces.
5. Run type checking, linting, production build, existing tests, and responsive/accessibility checks available in the environment.

## Acceptance checklist

- [ ] New design tokens are centralized and documented.
- [ ] Shared primitives cover repeated controls and states.
- [ ] Public pages communicate product purpose and limitations clearly.
- [ ] Member, staff, and admin surfaces have distinct operational hierarchy.
- [ ] No backend/API/auth/RBAC behavior is changed.
- [ ] No fake data or unsupported product claims are introduced.
- [ ] Responsive layouts remain usable at 360px through 1920px.
- [ ] Keyboard focus, labels, status semantics, contrast, and reduced motion are reviewed.
- [ ] `docs/DESIGN_SYSTEM.md` and `docs/UI_UX_REDESIGN_REPORT.md` document the implemented result and verification limits.
