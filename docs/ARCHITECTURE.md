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

## Testing strategy

| Level | Tool | What it proves |
| --- | --- | --- |
| Unit | Vitest | Rules, mappers, token helpers, query builders — fast, no I/O |
| Integration | Vitest + Supertest | Real HTTP, real middleware, real Postgres, real constraints |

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
