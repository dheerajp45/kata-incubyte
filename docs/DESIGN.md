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
`AuthLayout`, `PageLoader`, `SkeletonCard`, `EventCard`, `SearchFilters`,
`Pagination`, `BookingModal`, `BookingCard`, `ConfirmDialog`, `Toast`,
`AdminEventForm`, `AddSeatsDialog`, `AdminRoute`, `AppLayout`.

Every interactive element has a visible focus ring (`ring-brand-500` with paper
offset), and every form error is announced with `role="alert"` and
`aria-describedby`.

## Availability language

Status is never colour-only; each state has a word:

| State | Badge | Tone |
| --- | --- | --- |
| Available | `Available` (plus "42 seats left" beside it) | `success.100` on `success.600` |
| Only N left (≤ 5) | `Only 4 left` | `coral.100` on `coral.600` |
| Sold out | `Sold out` | `danger.100` on `danger.600` |
| Started | `Started` | warm grey on `ink.soft` |

Booking is disabled in the last two states, and the reason sits directly under
the button: "This event is sold out" / "Booking closed - this event has already
started". The button points at that text with `aria-describedby`.

## Booking modal

Centered sheet on desktop, bottom sheet on mobile. Paper surface, `rounded-3xl`,
`shadow-lift`, ink/45 backdrop with blur. Contents: eyebrow, event name, venue
and full date, a bordered ticket panel with the stepper and live total, inline
`Alert` for API errors, then the confirm action. Focus moves in on open, Tab
cycles inside the dialog, Escape and the backdrop close it, and the page behind
does not scroll. Success is a dark toast (`ink` surface, paper text) pinned
bottom-right, announced with `role="status"`.

## Booking history

Rows are cards, not a table: a small paper date block on the left, event name,
venue and time, then "2 tickets · booked 13 Dec 2026, 10:00". Price and action
sit right-aligned on desktop and split to either end on mobile. Confirmed uses
the success tint; cancelled rows drop to `opacity-75`, a warm-grey badge and a
"seats returned" line. Cancel is a secondary pill, never the primary action.

Destructive decisions use `ConfirmDialog`: centered card, display-face question,
one sentence of consequence, danger confirm and a secondary "Keep it". It does
not close on backdrop click, and both actions disable while the request runs.
The focus-trap/Escape/scroll-lock behaviour is shared with the booking modal via
`useFocusTrap`.

## Admin console

The same paper language, but organised for work rather than browsing. Four
summary tiles sit above the catalogue: a `text-[11px]` uppercase label and a
display-face number, nothing else - no sparklines, no invented trends. Each
event row carries its code as a violet eyebrow, the name, venue and date, then
seats and price in labelled columns, with Edit / Add seats / Delete clustered on
the right. Delete is the only ghost button, so it reads as the least likely
action.

The event form is a wide (`max-w-2xl`) two-column sheet: code and name on the
first row, venue across both, then category, date, price and seats. The code
field explains that it is upper-cased automatically. A 409 duplicate lands on the
code field itself; anything else becomes a form-level `Alert`. Adding seats is a
small confirm-sized dialog that restates current inventory before asking for an
amount.

A non-admin who types `/admin` gets an in-layout 403: a large display "403",
"Admins only", one sentence about what their account *can* do, and a primary
link back to events. No redirect, no dead end.

## Layout

- Wide app content: `max-w-6xl`, 16px gutters on mobile, 24px from `sm`.
- Event grid: 1 column mobile, 2 at `sm`, 3 at `lg`.
- Filter bar: one column on mobile, 12-column grid from `lg` (search 4, category
  3, dates 2+2, price 2+2, clear action on its own row).
- Auth: split screen from `lg`; below that the illustration collapses and the
  form gets the full width.
- Sticky translucent header with backdrop blur; footer stays minimal.

## Voice

Plain, warm, confident. "Find your next night out." "Nothing on the calendar
yet." Errors say what happened and what to do next - never raw HTTP codes.
