# NagarSathi Design System

## Direction

NagarSathi uses a calm, civic, editorial visual language: forest green for trust and action, ivory for warmth, sage for supportive surfaces, and terracotta for human emphasis and warnings. The system is intentionally restrained so operational information remains easy to scan.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| Forest | `#153C35` | primary action, navigation, headings |
| Green | `#28685A` | links, eyebrow labels, positive status |
| Ivory | `#F6F4ED` | page background |
| Sage | `#D9E7DF` | quiet surfaces, selected states |
| Text | `#25312F` | primary copy |
| Muted | `#737E78` | supporting copy, metadata |
| Terracotta | `#D97757` | brand accent and human emphasis |
| White | `#FFFFFF` | cards and readable content surfaces |

Tokens are defined as CSS variables in `apps/web/app/globals.css` and mirrored in Tailwind semantic colors. Components should use semantic tokens rather than introducing new one-off colors.

## Typography

- Sans: `Manrope`, with system fallbacks for offline/local development.
- Editorial: `Lora`, with Georgia fallback for short narrative headings and supporting statements.
- Eyebrows use uppercase, bold, tracked text sparingly for orientation.
- Body text uses comfortable line height and muted color for secondary information.

## Components

Shared primitives currently live in `apps/web/components/ui/`:

- `button.tsx` — primary, secondary, quiet, and danger actions.
- `badge.tsx` — semantic badges and centralized issue status labels.
- `states.tsx` — empty, error, and loading/skeleton states.

Existing product components remain responsible for domain composition: `AppShell`, issue lists/feed, admin overview/queue, auth form, and connection status. Domain behavior and API calls stay outside the visual primitives.

## Interaction and accessibility

- All interactive controls retain visible `:focus-visible` outlines.
- Motion is disabled or minimized when `prefers-reduced-motion: reduce` is active.
- Status treatment combines text with color; color is not the sole signal.
- Mobile navigation uses large hit areas and accessible labels.
- Private and role-protected content remains governed by the existing API; presentation does not replace authorization.

## Responsive behavior

The layout is designed around the requested review widths: 360px, 390px, 768px, 1024px, 1440px, and 1920px. The application shell uses a desktop sidebar and mobile bottom navigation. Dense operational content should prefer stacked/card presentation on narrow screens.
