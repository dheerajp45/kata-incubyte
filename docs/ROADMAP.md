# Roadmap

The build is split into phases. Each phase is:

1. tracked by a GitHub **issue** with acceptance criteria and a test plan,
2. developed on a `phase/<n>-<slug>` branch using **red → green → refactor**,
3. delivered through a **pull request** that closes the issue,
4. merged with a **merge commit** (never squashed) so the TDD rhythm survives in `main`.

Every commit where an AI assistant contributed carries a `Co-authored-by` trailer.

---

## Phase 0 — Foundations

**Goal:** a running skeleton with real infrastructure, not a mock.

- npm workspaces (`backend`, `frontend`) and shared scripts.
- Express app factory + server bootstrap, typed env config.
- Prisma schema: `User`, `Event`, `Booking` with relations, enums and unique constraints.
- Neon Postgres project provisioned; `DATABASE_URL` for dev and test.
- Error handling: `AppError` hierarchy, async wrapper, JSON error middleware.
- `GET /api/health` returning build/database status.
- Jest + Supertest wired; first smoke test.
- ESLint + Prettier; GitHub Actions CI (lint, typecheck, test).
- README, ROADMAP, prompts folder.

**Definition of done:** `npm test` passes locally and in CI; health endpoint responds.

---

## Phase 1 — Authentication & authorisation

**Goal:** users can register, log in, and access protected routes; admins are gated.

**Endpoints:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`

**Rules & tests**
- Email is required, valid, and unique (409 on duplicate).
- Password is hashed with bcrypt; the hash never leaves the service.
- Weak passwords rejected (`min 8` chars) with a clear message.
- Login returns `{ token, user }`; wrong credentials return 401 without leaking which field failed.
- `Authorization: Bearer <token>` middleware attaches `req.user`; missing/invalid/expired token → 401.
- `requireRole('ADMIN')` → 403 for non-admins.
- The first registered user can be promoted to admin through a seed/admin bootstrap script.

**Definition of done:** unit tests for the auth service, integration tests for all three routes,
role guard covered.

---

## Phase 2 — Events

**Goal:** admins manage events; everyone can browse and search.

**Endpoints:** `POST /api/events`, `GET /api/events`, `GET /api/events/search`,
`GET /api/events/:id`, `PUT /api/events/:id`, `DELETE /api/events/:id`

**Rules & tests**
- `POST` / `PUT` admin-only (403 otherwise, 401 unauthenticated).
- Event code unique across create **and** update; duplicates → 409 with a clear message.
- Validation: name, venue, category enum, future date, price ≥ 0, seats ≥ 1.
- `GET /api/events` returns upcoming events only, soonest first.
- Past events are excluded from upcoming lists but remain retrievable by id.
- Search filters: name, venue, category, `from`/`to` date range, `minPrice`/`maxPrice`,
  composed with AND semantics, validated and documented.
- `DELETE` removes the event and its bookings (or blocks when bookings exist — decision recorded).
- Seats available never go negative.

**Definition of done:** service unit tests for every rule, integration tests per route,
search combination test matrix.

---

## Phase 3 — Bookings

**Goal:** the money path — booking, inventory and cancellation.

**Endpoints:** `POST /api/events/:id/book`, `POST /api/events/:id/add-seats`,
`GET /api/bookings/me`, `POST /api/bookings/:id/cancel`

**Rules & tests**
- `tickets` must be an integer ≥ 1 → 400 otherwise, seats unchanged.
- `tickets` > seats available → 400/409, seats unchanged.
- Past or started event → 400, seats unchanged.
- Booking stores `userId`, `eventId`, `tickets`, `totalPrice` (price at booking time), timestamp,
  status `CONFIRMED`; ticket price snapshot survives later event price edits.
- Booking decreases seats atomically (transaction) so concurrent bookings cannot oversell.
- `GET /api/bookings/me` returns only the caller's bookings, newest first, with event summary.
- Cancel: owner only (403), before start only (400), `CONFIRMED` only (409 on double cancel),
  seats returned atomically, status becomes `CANCELLED`.
- `add-seats`: admin only, seats integer ≥ 1, adds to inventory.

**Definition of done:** concurrency test proving no oversell, full rule matrix covered,
seats invariant asserted after every failure path.

---

## Phase 4 — Frontend foundation

- Vite + React + TypeScript + Tailwind, path aliases, env-based API URL.
- Router, protected-route wrapper, auth context with token persistence.
- Typed API client with error normalisation and 401 handling.
- Login and register pages with inline validation and accessible errors.
- Layout, navigation, design tokens (colour, spacing, typography), empty/loading states.

---

## Phase 5 — Event browsing & booking

- Upcoming events dashboard, responsive card grid, seat availability badges.
- Search + filter bar (text, category, date range, price range) wired to `/api/events/search`.
- Booking modal: ticket stepper bounded by availability, total price preview, success/error states.
- Book button disabled and explained when sold out or already started.
- Skeleton loaders instead of layout shift.

---

## Phase 6 — My Bookings

- Booking list with event details, tickets, total paid, status and booking date.
- Cancel button only for confirmed bookings of future events owned by the user.
- Confirmation dialog, optimistic update, seat count refreshed.
- Cancelled bookings remain visible with a clear "cancelled" state.

---

## Phase 7 — Admin UI

- Admin-only routes and navigation.
- Create/edit event form with all fields, validation mirroring the API, duplicate-code error surfaced.
- Delete with confirmation, blocked with a readable message if the API refuses.
- Add seats control on each event.
- Admin dashboard summary (total events, seats, bookings).

---

## Phase 8 — Hardening & submission

- Coverage thresholds enforced; meaningful tests only.
- README: setup, architecture, API, screenshots, **My AI Usage**, test report.
- `docs/TEST_REPORT.md` generated from the final run.
- `prompts/` filled with complete, unedited AI conversations.
- Optional: deploy frontend (Vercel) and API (Render/Fly) with Neon.
- Final review: no secrets committed, `.env.example` accurate, clean git history.
