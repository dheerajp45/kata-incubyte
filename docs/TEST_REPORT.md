# Test report

Recorded on 2026-12-13 from `main` plus the Phase 8 branch, on Windows with Node 24
and a real PostgreSQL database (Neon) for the backend integration suite.

## Commands

```bash
npm run test:coverage   # backend: unit + integration with coverage
npm run test:coverage --workspace @kata/frontend   # frontend with coverage
```

## Totals

| Workspace | Test files | Tests | Result |
| --- | --- | --- | --- |
| Backend (`backend/`) | 18 | 147 | all passing |
| Frontend (`frontend/`) | 18 | 93 | all passing |

## Coverage

| Workspace | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| Backend | 94.23% (1225/1300) | 88.17% (246/279) | 96.82% (122/126) | 94.23% (1225/1300) |
| Frontend | 94.16% | 86.80% | 83.91% | 94.16% |

Enforced thresholds (a drop fails the build, locally and in CI):

| Workspace | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| Backend (`backend/vitest.config.ts`) | 85 | 80 | 85 | 85 |
| Frontend (`frontend/vite.config.ts`) | 90 | 80 | 80 | 90 |

`backend/src/server.ts` (process wiring) and interface-only `*.types.ts` files are
excluded from the backend denominator: they contain no runtime behaviour to test.
The frontend excludes `main.tsx`, the test setup and type declarations.

## What the suite proves

- **Backend unit** - service rules (event validation, booking limits, cancellation
  ownership and state, admin aggregation), mappers, token/password helpers, query
  building, env parsing, the auth rate limiter and the error handler.
- **Backend integration** - real HTTP through Supertest against real Postgres:
  registration/login, role guards, event CRUD and search, booking with atomic seat
  decrements, concurrent oversell protection, cancellation, admin summary, auth rate
  limiting, and the 404/health routes. Each test starts from a truncated schema.
- **Frontend** - auth lifecycle and guards, routing, event browsing with URL-synced
  filters, the booking modal, booking history with optimistic cancellation and
  rollback, the admin console (create/edit/delete/add seats, inline 409s), and the
  API client's error and 401 behaviour.

Coverage is a guardrail, not the goal: every rule in the brief has a test that fails
if the rule is removed.
