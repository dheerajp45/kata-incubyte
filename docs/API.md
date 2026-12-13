# API reference

Base URL: `http://localhost:4000/api` in development.

## Conventions

- Requests and responses are JSON (`Content-Type: application/json`).
- Authenticated routes expect `Authorization: Bearer <jwt>`.
- Money fields are numbers with two decimal places; they are stored as `DECIMAL(10,2)`.
- Timestamps are ISO-8601 strings in UTC.
- Every error uses one envelope:

```json
{
  "error": {
    "code": "CONFLICT",
    "message": "Event code is already in use",
    "details": [{ "field": "eventCode", "message": "Already in use" }]
  }
}
```

`details` is optional. `code` is stable and safe for clients to branch on.

| Status | When |
| --- | --- |
| 400 | Malformed body, failed validation, rule violation (past event, too many tickets) |
| 401 | Missing, malformed or expired token; wrong login credentials |
| 403 | Authenticated but not allowed (non-admin, cancelling someone else's booking) |
| 404 | Unknown route or resource |
| 409 | State conflict (duplicate event code, sold out, double cancellation, delete with active bookings) |
| 500 | Unexpected failure — details are logged, never returned |

## Health

### `GET /api/health`

Public. `200` when the API and database are reachable, `503` otherwise.

```json
{
  "status": "ok",
  "database": "up",
  "uptime": 42,
  "timestamp": "2026-12-13T09:00:00.000Z"
}
```

## Authentication

| Method | Route | Access | Status |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | implemented |
| POST | `/api/auth/login` | Public | implemented |
| GET | `/api/auth/me` | Bearer | implemented |

### `POST /api/auth/register`

Creates an account and returns a session. `201 Created`.

```http
POST /api/auth/register
Content-Type: application/json

{ "name": "Ada Lovelace", "email": "ada@example.com", "password": "correct-horse" }
```

```json
{
  "user": {
    "id": "8f3c…",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "role": "USER",
    "createdAt": "2026-12-13T09:12:00.000Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIs…"
}
```

Rules:

- `name` 2–80 characters; `email` valid and unique (case-insensitive); `password` 8–72 characters.
- A duplicate email returns `409 CONFLICT`.
- Invalid fields return `400 VALIDATION_ERROR` with one detail per field.
- The password hash is never returned.

### `POST /api/auth/login`

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "ada@example.com", "password": "correct-horse" }
```

`200 OK` with the same body shape as register. A wrong password and an unknown
email both return `401` with `Invalid email or password` — the API never reveals
whether an account exists.

### `GET /api/auth/me`

```http
GET /api/auth/me
Authorization: Bearer <token>
```

`200 OK`:

```json
{ "user": { "id": "8f3c…", "name": "Ada Lovelace", "email": "ada@example.com", "role": "USER", "createdAt": "2026-12-13T09:12:00.000Z" } }
```

The user is re-read from the database on every request, so a role change takes
effect immediately rather than when the token expires.

## Events

| Method | Route | Access | Status |
| --- | --- | --- | --- |
| POST | `/api/events` | Admin | implemented |
| GET | `/api/events` | Bearer | implemented |
| GET | `/api/events/search` | Bearer | implemented |
| GET | `/api/events/:id` | Bearer | implemented |
| PUT | `/api/events/:id` | Admin | implemented |
| DELETE | `/api/events/:id` | Admin | implemented |
| POST | `/api/events/:id/book` | Bearer | implemented |
| POST | `/api/events/:id/add-seats` | Admin | implemented |

Every events route requires a bearer token; `POST`, `PUT` and `DELETE` also
require the `ADMIN` role. Unauthenticated requests get `401`, authenticated
non-admins get `403`.

An event is returned as:

```json
{
  "event": {
    "id": "0b1f…",
    "eventCode": "GALA-2026",
    "name": "Winter Gala",
    "venue": "Grand Hall",
    "category": "CONCERT",
    "eventDate": "2027-01-20T18:30:00.000Z",
    "ticketPrice": 99.5,
    "seatsAvailable": 100,
    "createdAt": "2026-12-13T09:12:00.000Z",
    "updatedAt": "2026-12-13T09:12:00.000Z"
  }
}
```

`category` is one of `CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`, `OTHER`.

### `POST /api/events`

Admin. `201 Created` with `{ event }`.

```http
POST /api/events
Authorization: Bearer <admin token>
Content-Type: application/json

{
  "eventCode": "GALA-2026",
  "name": "Winter Gala",
  "venue": "Grand Hall",
  "category": "CONCERT",
  "eventDate": "2027-01-20T18:30:00.000Z",
  "ticketPrice": 99.5,
  "seatsAvailable": 100
}
```

Rules:

- `eventCode` is trimmed and upper-cased, 3–30 characters of letters, digits and
  hyphens, and unique (case-insensitively). A duplicate returns `409` naming the
  code; the database unique index is the final guarantee under concurrency.
- `name` 1–120 and `venue` 1–160 characters; both are trimmed.
- `eventDate` must be in the future → `400` otherwise.
- `ticketPrice` ≥ 0; `seatsAvailable` is an integer ≥ 1 → `400` otherwise.

### `GET /api/events`

Upcoming events only, sorted by `eventDate` ascending.

| Query | Default | Notes |
| --- | --- | --- |
| `page` | `1` | integer ≥ 1 |
| `limit` | `12` | integer 1–50 |

```json
{
  "events": [{ "id": "0b1f…", "eventCode": "GALA-2026", "name": "Winter Gala" }],
  "meta": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 }
}
```

Events that have already started are excluded from this list and from search,
but remain retrievable by id so booking history keeps working.

### `GET /api/events/search`

Same response shape as the listing, with AND-composed filters:

| Query | Matches |
| --- | --- |
| `q` | `name` or `venue`, case-insensitive substring |
| `category` | one of the categories above |
| `from` / `to` | inclusive `eventDate` range, ISO-8601 |
| `minPrice` / `maxPrice` | inclusive `ticketPrice` range |
| `page` / `limit` | as above |

Ranges are validated: `from` after `to` or `minPrice` greater than `maxPrice`
returns `400 VALIDATION_ERROR` instead of an empty page.

### `GET /api/events/:id`

`200 OK` with `{ event }` for any stored event, including past ones.
A malformed id returns `400`; an unknown id returns `404`.

### `PUT /api/events/:id`

Admin. Partial update: send only the fields to change. `200 OK` with the updated
`{ event }`. The same validation applies, and an event may keep its own code —
only a code owned by *another* event returns `409`. Unknown id → `404`.

### `DELETE /api/events/:id`

Admin. `204 No Content`. An event with confirmed bookings is not deleted:
`409 CONFLICT` asks the admin to cancel them first. Cancelled bookings are
removed alongside the event. Unknown id → `404`.

### `POST /api/events/:id/book`

Any signed-in user books tickets for themselves. `201 Created` with
`{ booking }`.

```http
POST /api/events/<event id>/book
Authorization: Bearer <token>
Content-Type: application/json

{ "tickets": 2 }
```

```json
{
  "booking": {
    "id": "3c9d…",
    "tickets": 2,
    "totalPrice": 199,
    "status": "CONFIRMED",
    "bookedAt": "2026-12-13T10:20:00.000Z",
    "cancelledAt": null,
    "event": {
      "id": "0b1f…",
      "eventCode": "GALA-2026",
      "name": "Winter Gala",
      "venue": "Grand Hall",
      "eventDate": "2027-01-20T18:30:00.000Z",
      "ticketPrice": 99.5
    }
  }
}
```

Rules:

- `tickets` is an integer ≥ 1 → `400 VALIDATION_ERROR` otherwise.
- An event that has already started is not bookable → `400`.
- More tickets than `seatsAvailable` → `409 CONFLICT` naming the seats left.
  Seats are decremented in the same transaction as the insert, with a
  conditional `seatsAvailable >= tickets` update, so concurrent requests
  cannot oversell.
- `totalPrice` is a snapshot: later edits to the event price do not change it.
- Unknown event → `404`, malformed id → `400`, no token → `401`.

### `POST /api/events/:id/add-seats`

Admin. Adds inventory without changing the price. `200 OK` with the updated
`{ event }`.

```http
POST /api/events/<event id>/add-seats
Authorization: Bearer <admin token>
Content-Type: application/json

{ "seats": 50 }
```

`seats` is an integer ≥ 1 → `400` otherwise. Normal users get `403`, unknown
events `404`.

## Bookings

| Method | Route | Access | Status |
| --- | --- | --- | --- |
| GET | `/api/bookings/me` | Bearer | implemented |
| POST | `/api/bookings/:id/cancel` | Owner | implemented |

### `GET /api/bookings/me`

Returns the caller's bookings, newest first, with pagination metadata. Accepts
`page` (default `1`) and `limit` (default `12`, max `50`).

```json
{
  "bookings": [
    {
      "id": "3c9d…",
      "tickets": 2,
      "totalPrice": 199,
      "status": "CONFIRMED",
      "bookedAt": "2026-12-13T10:20:00.000Z",
      "cancelledAt": null,
      "event": {
        "id": "0b1f…",
        "eventCode": "GALA-2026",
        "name": "Winter Gala",
        "venue": "Grand Hall",
        "eventDate": "2027-01-20T18:30:00.000Z",
        "ticketPrice": 99.5
      }
    }
  ],
  "meta": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 }
}
```

Cancelled bookings stay in the list with `status: "CANCELLED"` and a
`cancelledAt` timestamp.

### `POST /api/bookings/:id/cancel`

The owner cancels a booking. `200 OK` with the updated `{ booking }`.

```http
POST /api/bookings/<booking id>/cancel
Authorization: Bearer <token>
```

Rules:

- Someone else's booking → `403`; unknown booking → `404`.
- Only bookings for events that have not started → `400` otherwise.
- Only `CONFIRMED` bookings → `409` on a second cancel.
- Seats are returned exactly once, in the same transaction that flips the
  status, so retries cannot inflate inventory.

## Admin

| Method | Route | Access | Status |
| --- | --- | --- | --- |
| GET | `/api/admin/summary` | Admin | implemented |

### `GET /api/admin/summary`

Admin-only aggregate numbers for the dashboard. `200 OK`:

```http
GET /api/admin/summary
Authorization: Bearer <admin token>
```

```json
{
  "summary": {
    "events": 12,
    "upcoming": 8,
    "seatsAvailable": 340,
    "bookings": 57
  }
}
```

| Field | Meaning |
| --- | --- |
| `events` | Every stored event, past or future |
| `upcoming` | Events whose `eventDate` is still ahead |
| `seatsAvailable` | Sum of `seatsAvailable` across every event |
| `bookings` | `CONFIRMED` bookings only; cancellations are excluded |

The counts are computed by the database (`count` / `aggregate`), not by loading
rows. A normal user gets `403`, an anonymous caller `401`.

This document is updated in the same pull request that ships each endpoint, so
"planned" never lingers behind `main`.
