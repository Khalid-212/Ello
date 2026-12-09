# Ello

AI phone receptionist (MVP: browser demo for a single dealership). This repo is an npm workspaces monorepo.

| Path | Role |
| --- | --- |
| `apps/web` | Next.js demo (home, receptionist, dashboard) |
| `apps/voice` | Voice gateway stub (Part 4) |
| `packages/core` | Booking, tools, prompts |
| `packages/db` | Prisma schema, client, seed |
| `packages/config` | Shared env schema and TypeScript base |

## Requirements

- Node.js 22 (`nvm use` reads `.nvmrc`)
- Docker (local Postgres for the app and tests)
- A `GEMINI_API_KEY`

## Setup

```bash
cp .env.example .env
# Set GEMINI_API_KEY. For local Docker Postgres also set:
# DATABASE_URL="postgresql://ello:ello@127.0.0.1:5439/ello"
# DIRECT_URL="postgresql://ello:ello@127.0.0.1:5439/ello"

docker compose up -d
npm install
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Demo call: `/receptionist`. Staff dashboard: `/dashboard`.

## Scripts (from the repo root)

| Script | What it does |
| --- | --- |
| `npm run dev` | Next.js dev server |
| `npm run build` | Production build of the web app (does **not** migrate or seed) |
| `npm start` | Production server after `build` |
| `npm run lint` | ESLint for the web app |
| `npm run typecheck` | `tsc --noEmit` in every workspace |
| `npm test` | Booking characterisation tests (needs Docker Postgres) |
| `npm run db:generate` | Prisma client |
| `npm run db:migrate` | Dev migrations |
| `npm run db:deploy` | Apply migrations (`prisma migrate deploy`) |
| `npm run db:seed` | Seed AutoCare Motors if the database is empty |
| `npm run db:reset` | Destructive local reset |

## Tests

`npm test` talks to `ello_test` on `localhost:5439` (created by `docker compose up -d`). It does not use your app `DATABASE_URL`.
