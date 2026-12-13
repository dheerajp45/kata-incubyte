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
| POST | `/api/events` | Admin | planned |
| GET | `/api/events` | Public | planned |
| GET | `/api/events/search` | Public | planned |
| GET | `/api/events/:id` | Public | planned |
| PUT | `/api/events/:id` | Admin | planned |
| DELETE | `/api/events/:id` | Admin | planned |
| POST | `/api/events/:id/book` | Bearer | planned |
| POST | `/api/events/:id/add-seats` | Admin | planned |

## Bookings

| Method | Route | Access | Status |
| --- | --- | --- | --- |
| GET | `/api/bookings/me` | Bearer | planned |
| POST | `/api/bookings/:id/cancel` | Owner | planned |

This document is updated in the same pull request that ships each endpoint, so
"planned" never lingers behind `main`.
