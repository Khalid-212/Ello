# Repository Overview — Ello

> Evidence-based map of the codebase as of 2026-12-07. Claims cite files.
> Product docs (`.aies/PRD.md`, `.aies/ARCHITECTURE.md`, `.aies/IMPLEMENTATION_PLAN.md`,
> `.aies/PROJECT_STATUS.md`) are still unfilled templates and were not used as evidence.
> `README.md` is still the stock `create-next-app` text and does not describe this app.

## Purpose *(required)*

Ello is a web demo of a dealership service-desk voice receptionist. A caller opens
`/receptionist`, speaks to “Ello” (British English or Amharic), and the agent answers
from dealership data: hours, services, availability, and confirmed workshop bookings.
Staff can read the same data on `/dashboard`. The seeded dealership is AutoCare Motors
in Manchester (`src/lib/seed-dealership.ts`, `src/app/layout.tsx`).

The live call path is browser audio to Gemini Live. Booking and lookup tools run on
the Next.js server against PostgreSQL. There is no phone-network integration in the
code despite `CallSource.PHONE` existing on the schema.

## Stack *(required)*

| Layer | Evidence |
| --- | --- |
| Language | TypeScript, `"strict": true` (`tsconfig.json`). JSX `react-jsx`. Path alias `@/*` → `./src/*`. |
| Runtime / framework | Next.js `16.4.6`, React `19.3.0`, React DOM `19.3.0` (`package.json`). App Router under `src/app`. |
| Package manager | npm. `package-lock.json` is present. No `pnpm-lock.yaml` or `yarn.lock`. |
| Styling | Tailwind CSS `4.3.3` via `@import "tailwindcss"` plus a large hand-written stylesheet (`src/app/globals.css`). `@tailwindcss/turbopack` is wired in `next.config.ts`. |
| Fonts | `Syne` and `IBM_Plex_Mono` from `next/font/google` (`src/app/layout.tsx`). |
| Data | PostgreSQL via Prisma `7.10.1`, `@prisma/client`, `@prisma/adapter-pg`, and `pg` (`package.json`, `prisma/schema.prisma`, `src/lib/prisma.ts`). |
| AI | `@google/genai` `^2.32.0`. |
| Lint | ESLint `^9` with `eslint-config-next` `16.4.6` (`eslint.config.mjs`). Script: `npm run lint` → `eslint`. |
| Node version | Not pinned. No `engines` field in `package.json` and no `.nvmrc` / `.node-version` found. |

`next.config.ts` sets `cacheComponents: true`, `partialPrefetching: true`,
`experimental.agentFeedback: true`, and a Turbopack rule that loads `*.css` through
`@tailwindcss/turbopack`.

## Entry points & how to run *(required)*

Scripts in `package.json`:

| Script | Command | Notes |
| --- | --- | --- |
| `dev` | `next dev` | Local app. |
| `build` | `prisma generate && prisma migrate deploy && tsx prisma/seed.ts && next build` | Generate client, apply migrations, seed, then build. Requires a reachable database. |
| `start` | `next start` | Production server after `build`. |
| `lint` | `eslint` | No separate format script. |
| `db:generate` | `prisma generate` | Writes the client to `src/generated/prisma` (gitignored). |
| `db:migrate` | `prisma migrate dev` | Dev migrations. |
| `db:seed` | `tsx prisma/seed.ts` | Idempotent if any dealership row exists. |
| `db:reset` | `prisma migrate reset` | Destructive local reset. |

There is no `test` script.

HTTP entry points (`src/app`):

- `/` — marketing home with links to the demo call and the dashboard (`src/app/page.tsx`).
- `/receptionist` — renders the client `VoiceCall` component (`src/app/receptionist/page.tsx`).
- `/dashboard` — server component. Calls `connection()` then reads Prisma (`src/app/dashboard/page.tsx`). `src/app/dashboard/loading.tsx` is the loading UI.
- `src/app/layout.tsx` — root layout and metadata.

No `middleware.ts` was found.

### Live call flow (what the UI actually uses)

`src/components/voice-call.tsx` (`"use client"`) is the only client component found.

1. `POST /api/calls` creates a `Call` with `source: "WEB"` and `outcome: "IN_PROGRESS"` (`src/app/api/calls/route.ts`).
2. `POST /api/live/token` mints a one-use Gemini ephemeral token (30 minutes) constrained to the live model, system prompt, voice `Aoede`, and tool declarations (`src/app/api/live/token/route.ts`).
3. The browser connects with `GoogleGenAI.live.connect` using that token as the API key (`httpOptions.apiVersion: "v1alpha"`). Mic PCM is sent at 16 kHz; playback is 24 kHz PCM (`src/lib/audio.ts`).
4. Model tool calls are posted to `POST /api/tools/execute`, which calls `executeAgentTool` (`src/app/api/tools/execute/route.ts`, `src/lib/agent-tools.ts`).
5. Finalized transcript lines are posted to `POST /api/calls/[callId]/turns`.
6. Hang-up `PATCH /api/calls` sets `endedAt` and an outcome. A call already `BOOKED` is not overwritten (`src/app/api/calls/route.ts`).

Live model id: `gemini-2.5-flash-native-audio-latest` (`LIVE_MODEL` in `src/lib/receptionist-prompt.ts`).

### Other API routes (present, not called by the UI)

Grep of `src` found no `fetch` to these routes from `voice-call.tsx` or the pages:

- `POST /api/chat` — text turn with tools, no `callId`, so a booking is not linked to a call (`src/app/api/chat/route.ts`).
- `POST /api/voice/greet` — writes a greeting turn and returns server TTS audio (`src/app/api/voice/greet/route.ts`).
- `POST /api/voice/turn` — `runVoiceTurn` in `src/lib/voice-agent.ts`: `gemini-3.5-flash-lite` plus server-side TTS (`src/lib/tts.ts`).

Whether those routes are leftovers or a second intended interface is an open question.

## Module boundaries *(required)*

- `src/app/` — routes and route handlers. Pages stay thin; dashboard queries Prisma directly.
- `src/components/voice-call.tsx` — live-call UI, Gemini Live session, transcript, hang-up.
- `src/lib/audio.ts` — mic downsample to 16 kHz PCM, base64 helpers, `PcmPlayer`.
- `src/lib/receptionist-prompt.ts` — `CallLanguage` (`"en" | "am"`), live model id, system prompt. Prompt forbids inventing hours, prices, availability, or a confirmation code.
- `src/lib/agent-tools.ts` — Gemini function declarations and `executeAgentTool`. Tools: `get_dealership_info`, `list_services`, `get_service_info`, `check_availability`, `create_booking`, `end_call`.
- `src/lib/dealership.ts` — `DEFAULT_DEALERSHIP_SLUG = "autocare-motors"`, `getDealershipBySlug` (seeds if empty), GBP price formatting, opening-hour lines.
- `src/lib/appointments.ts` — service list, slot search, `createAppointment`.
- `src/lib/prisma.ts` — Prisma client singleton using the `PrismaPg` adapter and `DATABASE_URL`.
- `src/lib/gemini.ts` — shared `GoogleGenAI` client (`v1beta`). Throws at import if `GEMINI_API_KEY` is missing.
- `src/lib/voice-agent.ts` and `src/lib/tts.ts` — turn-based chat + speech. Used by `/api/voice/*` and, for TTS models, not by the live UI.
- `src/lib/seed-dealership.ts` — demo dealership, five services, three transfer targets, one sample customer/vehicle/appointment. `seedIfEmpty` no-ops when any `Dealership` row exists.
- `prisma/schema.prisma` — schema. Client generator output: `../src/generated/prisma` (gitignored in `.gitignore`).
- `prisma/migrations/` — one migration: `20261128102114_init_dealership_core`. Provider lock: `postgresql` (`prisma/migrations/migration_lock.toml`).
- `prisma/seed.ts` — calls `seedIfEmpty`. Also registered as `prisma.seed`.
- `prisma.config.ts` — Prisma 7 config. Migrations use `DIRECT_URL`. Comment says runtime uses pooled `DATABASE_URL`.
- `src/types/chat.ts` — `ChatRequest` / `ChatResponse`. Not imported elsewhere in `src` (grep).

## Data layer *(if applicable)*

PostgreSQL. Prisma schema has no `url`; the migrate URL is `env("DIRECT_URL")` in `prisma.config.ts`. Runtime client uses `process.env.DATABASE_URL` through `@prisma/adapter-pg` (`src/lib/prisma.ts`).

Models (`prisma/schema.prisma`): `Dealership`, `OpeningHour`, `ServiceType`, `Customer`, `Vehicle`, `Appointment`, `TransferTarget`, `Call`, `CallTurn`.

Enums: `AppointmentStatus` (`PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED`, `NO_SHOW`), `CallOutcome` (`IN_PROGRESS`, `INFO`, `BOOKED`, `TRANSFERRED`, `ABANDONED`, `FAILED`), `CallSource` (`WEB`, `PHONE`, `STAFF`).

Relations are dealership-scoped. Cascade deletes from dealership (and from customer/vehicle onto appointments). `ServiceType` delete is `Restrict`. `Appointment.call` is `SetNull`. Vehicle registration is unique per dealership. `Appointment.confirmationCode` is globally unique.

Slot rules (`src/lib/appointments.ts`): 30-minute grid inside that day’s `OpeningHour`, skipping slots that overlap any `PENDING` or `CONFIRMED` appointment at the dealership (one shared diary, not bays). `createAppointment` always inserts a new `Customer`, upserts `Vehicle` by registration (and reassigns `customerId`), then creates a `CONFIRMED` appointment with `source: "WEB"` and a code `ACM-` plus 6 random characters. Seeded demo code is `ACM-DEMO01`.

`dayOfWeek` is documented as JS `Date.getDay()` (0 = Sunday). Prices are integer pence, formatted as GBP (`formatPriceFromPence`).

## External services & integrations *(if applicable)*

Google Gemini via `@google/genai`:

| Use | Model | API version | Where |
| --- | --- | --- | --- |
| Live voice | `gemini-2.5-flash-native-audio-latest` | `v1alpha` | Token route + browser `live.connect` |
| Turn-based text | `gemini-3.5-flash-lite` | `v1beta` (client in `src/lib/gemini.ts`) | `src/lib/voice-agent.ts`, `src/app/api/chat/route.ts` |
| TTS, Amharic | `gemini-3.8-flash-tts`, voice `Kore` | `v1beta` | `src/lib/tts.ts` |
| TTS, English | `gemini-3.8-flash-lite-tts`, voice `Aoede` | `v1beta` | `src/lib/tts.ts` |

Live token speech config uses voice `Aoede` for both languages (`src/app/api/live/token/route.ts`). Server TTS switches voice by language. The live UI does not call server TTS.

Environment variables referenced in code:

- `DATABASE_URL` — required at Prisma client construction (`src/lib/prisma.ts`).
- `DIRECT_URL` — required by Prisma config for migrations (`prisma.config.ts`).
- `GEMINI_API_KEY` — required by `src/lib/gemini.ts` (module-load throw) and checked again in the live token route.
- `NODE_ENV` — skips the dev Prisma singleton in production (`src/lib/prisma.ts`).

`.gitignore` ignores `.env*`. No committed `.env` or `.env.example` was found in the repo search.

No auth provider, session library, queue, or object storage dependency is in `package.json`.

## Authentication & authorization *(if applicable)*

None found. No `middleware.ts`, no session cookie, no user model. `/dashboard` and every API route are reachable without a credential.

`POST /api/tools/execute` accepts a tool name, args, and optional `callId` and runs `create_booking` (and the other tools) with no caller check. `POST /api/live/token` returns a Gemini ephemeral token to the browser (`uses: 1`, `expireTime` about 30 minutes). `PATCH /api/calls` and `POST /api/calls/[callId]/turns` update any id that exists.

This matches a local demo. It is not an access-control model.

## Tests *(if applicable)*

No test files (`*.test.*` / `*.spec.*`), no Vitest/Jest/Playwright config, and no `test` script in `package.json`. `/coverage` is gitignored, but nothing in the repo writes it. How to run tests: there is nothing to run.

`npm run lint` is the only automated check defined.

## Conventions to preserve *(required)*

- App Router under `src/app`, domain logic in `src/lib`, one client island for the call UI. Server pages do not fetch the app’s own API; the dashboard uses Prisma.
- Single demo dealership via `DEFAULT_DEALERSHIP_SLUG`. New reads go through `getDealershipBySlug` / `seedIfEmpty` rather than a hard-coded id.
- Tool results are `{ ok: true, ... }` or `{ ok: false, error }`. The prompt tells the model to speak only tool facts and only after `create_booking` returns a confirmation code.
- Booking success sets `Call.outcome` to `BOOKED`. Later turns and hang-up must not downgrade that outcome (enforced in `src/lib/voice-agent.ts` and `PATCH` in `src/app/api/calls/route.ts`).
- Bilingual copy is `"en" | "am"` (`CallLanguage`). UI status strings branch on that union in `voice-call.tsx`.
- Prices stay in pence. Opening hours stay as `"HH:MM"` strings plus a `closed` flag, not timestamps.
- Confirmation codes use the `ACM-` prefix.
- Generated Prisma client stays out of git (`/src/generated/prisma`). Run `npm run db:generate` after clone or schema changes.
- ESLint ignores `.next`, `out`, `build`, `next-env.d.ts`, and `src/generated/prisma` (`eslint.config.mjs`).
- Styling is mostly named classes in `src/app/globals.css` (dark ink/amber/green palette), with Tailwind v4 available. Do not assume utility-only markup.
- `voice-call.tsx` comments record two Live API constraints: do not pass extra client config into `live.connect` when the ephemeral token is already locked (socket closed with code 1000); do not set `lockAdditionalFields: []` on the token (older SDK emits invalid masks). Buffer `onmessage` until `connect()` resolves.

## Known constraints, gotchas & tech debt *(if applicable)*

- `npm run build` migrates and seeds. A build without `DIRECT_URL`, `DATABASE_URL`, and a database will fail before `next build`. `seedIfEmpty` skips when any dealership exists, so a non-empty database is not re-seeded.
- `src/lib/gemini.ts` throws while the module is evaluated if `GEMINI_API_KEY` is unset. Importing the turn-based routes or TTS pulls that in. The live token route constructs its own client and returns 500 instead.
- `seedIfEmpty` runs on dashboard and tool reads (`getDealershipBySlug`, `listActiveServices`). The first request can insert demo data.
- Every booking creates a new customer. Matching phone or name is not reused. Vehicle upsert can point an existing registration at the new customer (`src/lib/appointments.ts`).
- Slot times use `Date` local hours (`setHours` / `new Date(\`${date}T${time}:00\`)`). The seed appointment uses `setUTCHours`. Schema timezone is `Europe/London`, but slot math does not apply that zone. `DAY_START` / `DAY_END_*` constants in `appointments.ts` are only fallbacks for the response payload; the loop uses `OpeningHour`.
- Overlap is across the whole dealership diary, so one booking blocks that interval for every service.
- Transfer is prompt-and-data only. `get_dealership_info` returns `transferTargets`. There is no transfer tool. `Call.transferTo` and `CallOutcome.TRANSFERRED` are not written anywhere under `src` (grep).
- `CallSource.PHONE` is unused by application writes. Live and tool bookings use `WEB`. The seed appointment uses `STAFF`.
- `end_call` only returns `shouldEndCall` to the model. The browser then `PATCH`es outcome `INFO` (or `ABANDONED` on manual hang-up), unless the call is already `BOOKED`.
- `ScriptProcessorNode` (`createScriptProcessor`) is used for the mic graph (`src/lib/audio.ts`).
- `README.md` still says to edit `app/page.tsx` and describes a generic Next.js starter. The app lives in `src/app`.
- Unauthenticated `POST /api/tools/execute` can create real rows. Treat the demo database as untrusted if this process is exposed.

## Unknowns & open questions *(required)*

- [ ] Is the product still a single-dealership demo, or should slug, auth, and a real phone trunk be in scope? `PRD.md` does not say.
- [ ] Are `POST /api/chat`, `POST /api/voice/greet`, and `POST /api/voice/turn` still supported, or only the Gemini Live path?
- [ ] Where should this run (local Postgres vs hosted pooled `DATABASE_URL` / direct `DIRECT_URL`)? `.vercel` is gitignored, but no `vercel.json` or host config was found.
- [ ] Which Node.js version is required? Nothing in the repo pins it.
- [ ] Should appointment instants be computed in `Europe/London` rather than the server’s local zone?
- [ ] Is staff-desk authentication required before any later change, given `/dashboard` and tool execution are open?
- [ ] Should a repeat caller match an existing customer/vehicle instead of always inserting a customer?
- [ ] Is “transfer to a human” supposed to persist `TRANSFERRED` / `transferTo`, or is naming a target in speech enough?

## Related documents

`ARCHITECTURE.md` · `IMPLEMENTATION_PLAN.md` · `.aies/decisions/` — those files are still templates. This overview is the current description of the code.
