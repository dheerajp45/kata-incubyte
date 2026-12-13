# DESIGN

The visual system for the Tessera SPA. Everything here is implemented in
`frontend/tailwind.config.ts` and `frontend/src/index.css`; components use the
tokens rather than raw hex values.

## Point of view

Tessera should feel like a beautifully printed ticket, not a generic dashboard.
Warm paper, deep ink, a serif display face and one confident accent carry the
brand; the UI stays quiet so event posters and dates do the talking.

Mode: **Operate** - people are here to find an event and book it. Clarity wins,
and personality lives in the details: the ticket-stub mark, date blocks, the
perforated ticket illustration on the auth screen.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `paper` | `#f6f2ea` | Page background |
| `surface` | `#fffdf9` | Cards, inputs, sticky header |
| `ink` | `#1b1726` | Primary text, primary button |
| `ink-soft` | `#4a4458` | Secondary text |
| `ink-mute` | `#7b7388` | Metadata, captions |
| `line` | `#e3dcd1` | Borders and dividers |
| `brand.500` | `#5b3df5` | Accent, focus ring, links |
| `brand.700` | `#3c24b8` | Accent text on light backgrounds |
| `coral.500` | `#ff6b4a` | Highlight, low-stock badge, admin dot |
| `success.600` | `#1d7a4c` | Seats available |
| `danger.600` | `#c02b2b` | Errors and sold out |

Category chips use the same palette at low tint (`brand.50`, `success.100`,
`coral.100`, blue, warm grey) so five categories stay distinguishable without
introducing five new hues.

Text/background pairs meet WCAG AA; the accent is never used for body copy on
paper.

## Typography

| Role | Face | Notes |
| --- | --- | --- |
| Display | **Fraunces** | Headings and dates. Optical sizing gives the ticket-print feel. |
| UI/body | **Manrope** | Forms, buttons, labels and paragraphs. |

Scale: 4xl-6xl display for page titles, `text-lg` section titles, `text-sm`
body, `text-[11px]` uppercase eyebrows with `0.24em` tracking. Numerals in date
blocks are display-face and tabular by eye.

Fonts load from Google Fonts with `system-ui`/Georgia fallbacks, so the layout
survives an offline load.

## Shape, depth and motion

- Cards: `rounded-3xl`, 1px `line` border, `shadow-card`; hover lifts 4px and
  deepens the shadow.
- Buttons and chips are pill-shaped; inputs use `rounded-xl`.
- The auth screen pairs a dark ink panel with the paper form; a decorative
  ticket stub is `aria-hidden`.
- Motion is restrained: a 500ms `rise` on page entry, 200ms fades for alerts
  and modals, shimmer skeletons instead of spinners for content. All motion is
  decorative; nothing depends on it.

## Components

`Button` (primary/secondary/ghost/danger, sm/md/lg, loading), `Field`
(label + input + hint/error wired with ids), `Alert`, `BrandMark`,
`AuthLayout`, `PageLoader`, `SkeletonCard`, `EventCard`, `AppLayout`.

Every interactive element has a visible focus ring (`ring-brand-500` with paper
offset), and every form error is announced with `role="alert"` and
`aria-describedby`.

## Layout

- Wide app content: `max-w-6xl`, 16px gutters on mobile, 24px from `sm`.
- Event grid: 1 column mobile, 2 at `sm`, 3 at `lg`.
- Auth: split screen from `lg`; below that the illustration collapses and the
  form gets the full width.
- Sticky translucent header with backdrop blur; footer stays minimal.

## Voice

Plain, warm, confident. "Find your next night out." "Nothing on the calendar
yet." Errors say what happened and what to do next - never raw HTTP codes.
