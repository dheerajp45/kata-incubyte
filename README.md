# Event Ticket Booking System

![CI](https://github.com/dheerajp45/kata-incubyte/actions/workflows/ci.yml/badge.svg)

A full-stack event ticket booking platform built for the **Incubyte TDD Kata**.
Users can browse upcoming events, book tickets, and manage their bookings; admins can
publish and maintain events and top up seat inventory.

> Status: **complete** - built in phases, each one driven by tests, tracked as a
> GitHub issue, and delivered through a pull request. See [docs/ROADMAP.md](docs/ROADMAP.md).

---

## Table of contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [API reference](#api-reference)
- [Testing](#testing)
- [My AI Usage](#my-ai-usage)
- [Roadmap](#roadmap)

---



## What it does

**Visitors**

- Register an account and sign in with email + password.
- Browse all upcoming events with live seat availability.
- Search and filter events by name, venue, category, date range and price range.
- Book one or more tickets; the seat count updates immediately.
- See a personal booking history with total price paid and booking status.
- Cancel a booking before the event starts and get the seats released.

**Admins**

- Create, update and delete events, with duplicate codes and past dates rejected inline.
- Add seats to an existing event without touching the price.
- See a dashboard summary of events, upcoming events, seats on sale and confirmed bookings.
- Everything a visitor can do, plus the management tools and an admin-only /admin console.

**Business rules enforced by the API**

- Event codes are unique; a duplicate is rejected with a clear error.
- Ticket counts must be whole numbers ≥ 1 and may not exceed available seats.
- Past events cannot be booked.
- Every booking snapshots the user, event, ticket count, total price, timestamp and status.
- Only the owner can cancel, only before the event starts, and only once — cancelled seats
return to inventory.

---



## Screenshots


|                                                          |                                                      |
| -------------------------------------------------------- | ---------------------------------------------------- |
| ![Sign in](docs/screenshots/01-sign-in.jpeg)             | ![Events dashboard](docs/screenshots/02-events.jpeg) |
| Sign in                                                  | Events dashboard with live availability and filters  |
| ![Booking modal](docs/screenshots/03-booking-modal.jpeg) | ![My bookings](docs/screenshots/04-my-bookings.jpeg) |
| Booking modal with a live total                          | My bookings, with cancellation                       |
| ![Admin console](docs/screenshots/05-admin.jpeg)         |                                                      |
| Admin console: summary tiles and the catalogue           |                                                      |


---



## Tech stack


| Layer          | Choice                             | Why                                                                |
| -------------- | ---------------------------------- | ------------------------------------------------------------------ |
| API            | **Node.js + TypeScript + Express** | Small, explicit, easy to unit test layer by layer.                 |
| ORM            | **Prisma**                         | Typed schema + migrations; the schema doubles as documentation.    |
| Database       | **PostgreSQL (Neon)**              | Real Postgres, hosted, branchable for test/prod separation.        |
| Auth           | **JWT (Bearer)** + **bcrypt**      | Stateless tokens, hashed passwords.                                |
| Validation     | **Zod**                            | One schema validates the HTTP boundary and documents the contract. |
| Backend tests  | **Vitest + Supertest**             | Fast unit tests for services, real HTTP tests for routes.          |
| Frontend       | **React 18 + TypeScript + Vite**   | Fast SPA, no server-rendering complexity.                          |
| Styling        | **Tailwind CSS**                   | Utility-first, responsive by default.                              |
| Frontend tests | **Vitest + React Testing Library** | Same mental model as Jest, native to Vite.                         |


---



## Architecture

```
Browser (React SPA)
        │  JSON over HTTPS, Authorization: Bearer <jwt>
        ▼
Express API
  routes → validate (Zod) → controller → service → repository → Prisma → PostgreSQL
```

Design choices worth calling out:

- **Layered per feature module.** Each of `auth`, `events`, `bookings` owns its router,
controller, service, repository and schemas. Dependencies point inward: controllers know
services, services know repositories, repositories know Prisma. No layer skips a level.
- **Services hold business rules.** Controllers only translate HTTP. That is what makes
rules like "no double cancellation" testable without spinning up a server.
- **Errors are typed.** A small `AppError` hierarchy turns domain failures into consistent
JSON responses (`400`, `401`, `403`, `404`, `409`).
- **The database is the last line of defence.** Unique constraints back up service-level
validation, because concurrent requests will otherwise slip past a `findFirst` check.

Full write-up: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---



## Repository layout

```
.
├── backend/            Express + Prisma API
│   ├── prisma/         schema + migrations
│   ├── src/
│   │   ├── config/     env parsing
│   │   ├── common/     shared errors, middleware, helpers
│   │   └── modules/    auth | events | bookings | admin (router/controller/service/repository)
│   └── tests/          unit + integration tests
├── frontend/           React + Vite SPA
│   └── src/
│       ├── components/ layout, route guards, UI primitives
│       ├── contexts/   auth session provider
│       ├── lib/        API client, formatters, token storage
│       ├── pages/      login, register, events, bookings, admin, 404
│       └── types/      shared API types
├── docs/               architecture, API reference, roadmap
└── prompts/            complete AI chat history (assessment requirement)
```

---



## Getting started

> These commands assume Node.js 20+ and npm 10+.

```bash
# 1. Clone
git clone <repo-url> && cd kata-incubyte

# 2. Install workspace dependencies (backend + frontend)
npm install

# 3. Configure the environments
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
#    then set DATABASE_URL and JWT_SECRET in backend/.env

# 4. Apply the database schema
npm run db:migrate

# 5. Start both apps (two terminals)
npm run dev       # API  -> http://localhost:4000
npm run dev:web   # SPA  -> http://localhost:5173
```

- API: [http://localhost:4000](http://localhost:4000)
- Web: [http://localhost:5173](http://localhost:5173)

Detailed setup (Neon provisioning, migrations, seeded accounts) lives in
[docs/SETUP.md](docs/SETUP.md).

---



## API reference

Full request/response examples: [docs/API.md](docs/API.md).


| Method   | Endpoint                    | Access        | Purpose                        |
| -------- | --------------------------- | ------------- | ------------------------------ |
| `POST`   | `/api/auth/register`        | Public        | Create an account              |
| `POST`   | `/api/auth/login`           | Public        | Exchange credentials for a JWT |
| `GET`    | `/api/auth/me`              | Authenticated | Current user profile           |
| `POST`   | `/api/events`               | Admin         | Create an event                |
| `GET`    | `/api/events`               | Authenticated | List upcoming events           |
| `GET`    | `/api/events/search`        | Authenticated | Search / filter events         |
| `GET`    | `/api/events/:id`           | Authenticated | Single event                   |
| `PUT`    | `/api/events/:id`           | Admin         | Update an event                |
| `DELETE` | `/api/events/:id`           | Admin         | Delete an event                |
| `POST`   | `/api/events/:id/book`      | Authenticated | Book tickets                   |
| `POST`   | `/api/events/:id/add-seats` | Admin         | Increase seat inventory        |
| `GET`    | `/api/bookings/me`          | Authenticated | My bookings                    |
| `POST`   | `/api/bookings/:id/cancel`  | Owner         | Cancel a booking               |
| `GET`    | `/api/admin/summary`        | Admin         | Dashboard counts               |


---



## Testing

```bash
npm test               # all workspaces
npm run test:unit      # backend unit tests only
npm run test:integration
npm run test:coverage  # backend coverage report
npm run test:web       # frontend suite
```

The suite follows **red → green → refactor**: every behaviour is expressed as a failing
test first, then implemented, then cleaned up. The commit history shows that rhythm, and
the test report is saved in [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

---



## My AI Usage

This project was built with **DeepSeek V4.1 Flash** running inside OpenCode as a pairing
partner. I stayed in the driver's seat: deciding architecture, reviewing every diff,
writing the tests where they mattered most, and pushing back when generated code was
clever but not clear.

**What I used it for**

- **Scaffolding** — workspace layout, TypeScript/ESLint config, Prisma schema, CI workflow.
- **TDD partner** — drafting failing tests from the business rules, then implementing the
service methods one behaviour at a time.
- **Boilerplate** — Express routers, Zod schemas, typed API client, reusable React
components and form state.
- **Review** — asking it to critique my own code for SOLID violations, duplicated logic,
and missing edge cases.

**How I kept it honest**

- Every commit where AI contributed carries a `Co-authored-by` trailer.
- The full chat history lives in `[prompts/](prompts/)`, unedited beyond redacting
paths and credentials. OpenCode compacts long sessions, so the export keeps every
retained message plus the tool's own summaries of the compacted ones.
- Business rules were written as tests before code, so correctness was verified by the
suite rather than by trusting the model.
- No code was copied from other repositories; everything was generated for this codebase  
and reviewed before landing.

---



## Roadmap


| Phase | Scope                                                    | Status |
| ----- | -------------------------------------------------------- | ------ |
| 0     | Foundations: workspaces, API skeleton, Prisma schema, CI | done   |
| 1     | Authentication and authorisation                         | done   |
| 2     | Events: CRUD, unique codes, search & filters             | done   |
| 3     | Bookings: rules, price snapshot, cancellation            | done   |
| 4     | Frontend foundation: routing, auth, design system        | done   |
| 5     | Event browsing and booking flow                          | done   |
| 6     | My Bookings and cancellation UX                          | done   |
| 7     | Admin event management UI                                | done   |
| 8     | Hardening, documentation (deployment optional)           | done   |


