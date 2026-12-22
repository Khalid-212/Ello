# Ello

AI phone receptionist (browser demo for a seeded US business). This repo is an npm workspaces monorepo.

| Path | Role |
| --- | --- |
| `apps/web` | Next.js app (auth, dashboard, telephony webhooks) |
| `apps/voice` | Voice gateway (browser + Telnyx media) |
| `packages/core` | Tenancy, booking engine, tools, prompts, inbound routing |
| `packages/db` | Prisma schema, client, seed |
| `packages/telephony` | Telnyx adapter, μ-law codec, webhook signatures |
| `packages/voice-providers` | Gemini Live (and later OpenAI Realtime) |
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
| `npm run dev` | Web (3000) + voice gateway (8787) |
| `npm run build` | Production build of the web app. Vercel production builds apply pending migrations first. Does **not** seed. |
| `npm start` | Production server after `build` |
| `npm run lint` | ESLint for the web app |
| `npm run typecheck` | `tsc --noEmit` in every workspace |
| `npm test` | DB pool unit tests, plus core + telephony Vitest suites (needs Docker Postgres) |
| `npm run db:generate` | Prisma client |
| `npm run db:migrate` | Dev migrations |
| `npm run db:deploy` | Apply migrations (`prisma migrate deploy`) |
| `npm run db:seed` | Seed Riverside Auto Care if the database is empty |
| `npm run db:reset` | Destructive local reset |

## Tests

`npm test` talks to `ello_test` on `localhost:5439` (created by `docker compose up -d`). It does not use your app `DATABASE_URL`.


test account 

ElloOwner-7kPm4nQx!