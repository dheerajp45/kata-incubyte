# Local setup

## Prerequisites

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | 20+ (22 recommended) | `node --version` |
| npm | 10+ | ships with Node |
| PostgreSQL | 15+ | local, Docker or [Neon](https://neon.com) |
| Git | any recent | |

The project runs fine against a local Postgres. The walkthrough below uses Neon
because it gives you a hosted database plus a separate branch for tests.

## 1. Install dependencies

```bash
npm install
```

This installs both workspaces. If npm reports blocked install scripts for
`prisma`, `@prisma/client`, `@prisma/engines` or `esbuild`, approve them:

```bash
npm approve-scripts prisma @prisma/client @prisma/engines esbuild
npm rebuild
```

## 2. Create the databases

With the Neon CLI (`npm i -g neon`):

```bash
neon projects create --name kata-incubyte --region-id aws-ap-southeast-1 --set-context
neon branches create --name test
```

Copy the connection strings:

```bash
neon connection-string main --pooled   # pooled, for the app
neon connection-string main            # direct, for migrations
neon connection-string test --pooled   # pooled, for tests
neon connection-string test            # direct, for test migrations
```

Add `&pgbouncer=true` to the pooled URLs. With a local Postgres, use
`postgresql://user:pass@localhost:5432/kata` instead.

## 3. Configure environment files

```bash
cp backend/.env.example backend/.env
cp backend/.env.example backend/.env.test
```

`backend/.env`

```env
NODE_ENV=development
PORT=4000
DATABASE_URL="<pooled url with pgbouncer=true>"
DIRECT_URL="<direct url>"
JWT_SECRET="<48 random bytes as hex>"
JWT_EXPIRES_IN="1h"
CORS_ORIGIN="http://localhost:5173"
```

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`backend/.env.test` is the same, but `NODE_ENV=test` and the URLs point at the
**test** database. Never point tests at development data: the suite truncates
tables.

The frontend reads one optional variable:

```bash
cp frontend/.env.example frontend/.env
```

`VITE_API_URL` defaults to `http://localhost:4000/api`, so the file is only
needed when the API runs elsewhere.

## 4. Create the schema

```bash
npm run db:migrate                     # dev database
```

Apply migrations to the test database without touching dev:

```bash
cd backend
DATABASE_URL="<test pooled url>" DIRECT_URL="<test direct url>" npx prisma migrate deploy
```

On Windows PowerShell:

```powershell
Get-Content .env.test | ForEach-Object {
  if ($_ -match '^([A-Z_]+)="?([^"]*)"?$') { Set-Item "Env:$($matches[1])" $matches[2] }
}
npx prisma migrate deploy
```

## 5. Run

```bash
npm run dev       # API with hot reload
npm run dev:web   # Vite dev server for the SPA
```

- API: <http://localhost:4000/api/health>
- Web: <http://localhost:5173>

## 6. Tests

```bash
npm test                 # everything
npm run test:unit        # backend, no database required
npm run test:integration # real Postgres, truncates the test database
npm run test:coverage    # backend coverage
npm run test:web         # frontend, jsdom
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API with hot reload |
| `npm run dev:web` | Vite dev server for the SPA |
| `npm run build` | Build both workspaces (`backend/dist`, `frontend/dist`) |
| `npm test` | Full test suite |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:migrate` | Create/apply a development migration |
| `npm run db:deploy` | Apply committed migrations (CI/production) |
| `npm run db:studio` | Prisma Studio |
| `npm run seed:admin` | Create or promote an admin (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`) |

## Troubleshooting

**`Environment variable not found: DIRECT_URL`** — Prisma's schema references
`DIRECT_URL`. Add it to `.env`, or set it to the same value as `DATABASE_URL`.

**`Can't reach database server`** — Neon suspends idle compute; the first query
after a pause can take a second. Check the host is the pooler host for
`DATABASE_URL` and the direct host for `DIRECT_URL`.

**Integration tests truncate data** — they run against `backend/.env.test` only.
Double-check that file before running them.

**`P1001` in CI** — the Postgres service is not ready; the workflow waits on
`pg_isready`, so this usually means a wrong `DATABASE_URL` in the job env.
