# Architecture

## Goals

The API must be easy to test and hard to break in production. Every decision
below exists to serve one of those two goals.

## Request lifecycle

```
HTTP request
  │
  ├─ helmet / cors / express.json     transport hardening
  ├─ Router                            route definition per feature module
  ├─ authenticate                      verifies the bearer token
  ├─ requireRole('ADMIN')              role gate
  ├─ validate(schema)                  Zod boundary validation
  ├─ Controller                        maps HTTP to a service call, no rules
  ├─ Service                           business rules, transactions, errors
  ├─ Repository                        Prisma queries, row → domain mapping
  └─ PostgreSQL                        constraints are the final guarantee
        │
        ▼
  Error middleware                     one JSON envelope for every failure
```

## Layers and why they exist

| Layer | Knows about | Must not know about |
| --- | --- | --- |
| Router | HTTP paths, middleware order | business rules |
| Controller | `req`/`res`, status codes | Prisma, SQL |
| Service | domain rules, repositories, `AppError` | Express types |
| Repository | Prisma, database rows | HTTP, business decisions |

A service never sees `Request`, so "only the owner can cancel" is testable with
a plain object. A controller never checks permissions itself, so the rule
cannot drift between endpoints.

## Feature modules

```
src/modules/<feature>/
  <feature>.router.ts       routes + middleware wiring
  <feature>.controller.ts   HTTP in/out
  <feature>.service.ts      business rules
  <feature>.repository.ts   persistence
  <feature>.schemas.ts      Zod contracts
  <feature>.mapper.ts       row → API response
```

Modules communicate through services, never by reaching into another module's
repository. That keeps the dependency graph acyclic.

## Error model

All failures end up as:

```json
{ "error": { "code": "CONFLICT", "message": "Event code is already in use", "details": [] } }
```

- Domain failures extend `AppError` and carry a status + stable code.
- Zod failures become `400 VALIDATION_ERROR` with `{ field, message }` entries.
- Unknown failures become `500 INTERNAL_ERROR`; the real reason is logged, never sent.
- `details` is optional and only present when it adds information.

## Decisions worth defending

**Unique event codes are enforced twice.** A service-level check produces the friendly
error; a database unique index guarantees correctness when two admin requests race.
The service check alone would be a TOCTOU bug.

**`Booking.totalPrice` is a snapshot.** Bookings must not change when an admin edits
the ticket price. Recomputing from the event on read would silently rewrite history.

**Seat decrements are conditional updates inside a transaction.** The booking insert and
the seat decrement commit together. The update uses `WHERE seatsAvailable >= tickets`,
so concurrent requests cannot oversell even if both read the same availability first.

**Events with active bookings cannot be deleted.** A cascade would erase purchase
history; a silent orphan would break history too. The API returns `409` and asks the
admin to cancel bookings first. Cancelled bookings do not block deletion.

**Past events stay in the database.** They are filtered out of listings, not deleted:
bookings reference them and users must still see their history.

**Money is `DECIMAL(10,2)`.** Floating point is never acceptable for prices. Values are
converted to `number` only in the response mapper, after PostgreSQL has done the maths.

## Frontend

The SPA mirrors the API's separation of concerns:

```
pages        route-level screens, data fetching + layout
components   presentational building blocks, filters, modal, route guards
contexts     session state (restore, login, logout, 401 handling)
hooks        reusable behaviour (debounced value)
lib          ApiClient, token storage, query builder, availability, formatters
types        shared request/response contracts
```

- **One API boundary.** `ApiClient` is the only place that knows about URLs,
  headers and HTTP statuses. Every failure becomes an `ApiError` with a stable
  code and optional field errors, so forms can render inline messages without
  parsing prose.
- **Auth is explicit.** `AuthProvider` owns the token lifecycle; the client is
  given the token, never reads storage itself. A 401 on an authenticated call
  clears the session once, while a failed login leaves it untouched.
- **Guards, not conditionals.** `ProtectedRoute` / `PublicOnlyRoute` keep
  redirect logic in one place and remember the intended destination.
- **The URL is the filter state.** Text, category, dates, price bounds and page
  live in query parameters. Refresh, back, and pasted links all rebuild the same
  view, and the fetch effect depends only on the serialised query.
- **Optimistic with a rollback.** Cancelling flips the row to Cancelled at once,
  replaces it with the server's booking on success, and restores the exact
  previous list (plus the API reason) if the call fails. The button itself is
  only rendered when the client-side rule and the API rule agree.
- **One availability model.** `lib/events.ts` decides Started / Sold out /
  Only N left / Available and the reason booking is closed. The card renders
  that answer; the API enforces the same rules, so the UI never advertises a
  booking the server would reject.
- **Admin is a capability, not a page flag.** The nav link is hidden for
  non-admins, `AdminRoute` renders an in-layout 403 instead of redirecting, and
  the API applies `authenticate` + `requireRole('ADMIN')` once for the whole
  `/api/admin` router. Hiding a link is never the security boundary.
- **The dashboard reads, it does not calculate.** Summary tiles come from
  `GET /api/admin/summary`; after any create, edit, delete or seat top-up the
  page refetches both the summary and the list, so numbers and rows cannot
  drift apart.
- **Design tokens only.** Colours, type, radii, shadows and motion live in
  `tailwind.config.ts`. Pages compose components; they do not invent styles.
  The system is documented in [DESIGN.md](DESIGN.md).

## Testing strategy

| Level | Tool | What it proves |
| --- | --- | --- |
| Backend unit | Vitest | Rules, mappers, token helpers, query builders — fast, no I/O |
| Backend integration | Vitest + Supertest | Real HTTP, real middleware, real Postgres, real constraints |
| Frontend | Vitest + Testing Library | Auth lifecycle, guards, forms and data states through the DOM |

Integration tests run against a dedicated database. Each test starts from a truncated
schema, so tests cannot pass because of leftover rows from a previous test.

Coverage is a starting point, not a target: every business rule from the brief has a
test that fails if the rule is removed.

## Security notes

- Passwords are hashed with bcrypt (cost 10+); hashes are never serialised.
- JWTs are signed with a validated ≥ 32 character secret and short expiry.
- 401 vs 403 is deliberate: unauthenticated vs authenticated-but-not-allowed.
- Error messages never reveal whether an email exists on login.
- `helmet` sets sensible headers; the JSON body is capped at 100 kB.
- CORS is restricted to configured origins.
