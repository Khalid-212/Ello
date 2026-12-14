# Architecture — Ello

> The technical shape of the system: *how* we build what `PRD.md` (v0.3) describes.
> Brownfield: the current architecture is summarised first, then the target.
> **Status:** APPROVED (2026-12-09). ADR-0002, 0003 and 0005 accepted by the owner;
> ADR-0001 and 0008 remain *proposed* (low-risk, revisit at Parts 1 and 10).
> Competitive note 2026-12-09: Wozena wraps Retell. That does **not** reopen
> ADR-0002. Later outbound/SMS (Texta) is post-v1 — see `COMPETITIVE_RESEARCH.md`.
> **2026-12-11:** superseded in part. Retell is the voice engine (ADR-0009) and
> outbound campaigns are pulled forward (PRD v0.4, plan Parts R and C). The
> gateway sections below describe the current code, which Part R replaces.

## Current architecture (summary)

See `REPOSITORY_OVERVIEW.md` for the pre-rebuild demo. As of Part 5: `apps/web`
(Next.js 16, Better Auth) mints a short-lived signed call token; the browser streams
PCM to `apps/voice` over `/call`. Telnyx (or the local fake adapter) posts a signed
inbound webhook; the web app routes number → LIVE business and answers with a
bidirectional μ-law stream to `apps/voice` `/telephony`. The gateway opens Gemini
Live server-side, transcodes phone μ-law 8 kHz ↔ PCM16 16 kHz, runs tools
in-process under `TenantContext`, meters `TELEPHONY_SECONDS`, and drains on
SIGTERM. `/api/live/token` and `/api/tools/execute` are gone. Number-purchase UI
is Part 6. Live PSTN is blocked on a funded Telnyx account.

What we keep: Next.js/React/TypeScript, Postgres + Prisma, `@google/genai`, the
grounded-answer prompt rules, the `{ ok, ... }` tool result shape, and the "never
downgrade a BOOKED outcome" rule.

What changes: the AI session moves from the browser to a server-side **voice
gateway**. Tools run on the server for an authenticated call context. Data becomes
multi-tenant and generic, not dealership-specific.

## Stack *(required)*

| Layer | Choice | Status |
| --- | --- | --- |
| Language | TypeScript (strict) everywhere | existing |
| Runtime | Node.js 22 LTS, pinned via `.nvmrc` and `engines` (local is 20.19 today) | proposed |
| Repo | npm workspaces monorepo | ADR-0001 |
| Web app | Next.js 16 (App Router, `cacheComponents`), React 19, Tailwind 4 | existing |
| Voice gateway | Node service using `ws`, long-running, separate deploy | ADR-0002 |
| Telephony | Provider adapter; Telnyx first, Twilio as the alternative | ADR-0003 |
| Realtime AI | Provider adapter; Gemini Live first, OpenAI Realtime second | ADR-0004 |
| Database | PostgreSQL (managed, US region) via Prisma 7 + `@prisma/adapter-pg` | existing |
| Auth | Better Auth with the organization plugin, Prisma adapter | ADR-0005 |
| Tenancy | Shared schema, `businessId` on every tenant row, enforced in the data layer | ADR-0006 |
| Validation | `zod` at every trust boundary | proposed |
| Background jobs | `pg-boss` (Postgres-backed queue), run by the voice service | proposed |
| Email | Transactional email provider (Resend proposed) | proposed |
| Time zones | Business IANA zone; store UTC; a tz library (`@date-fns/tz` proposed) | proposed |
| Tests | Vitest (unit + integration against a real Postgres), Playwright (E2E) | proposed |
| Errors & logs | Sentry + structured JSON logs (`pino`) | proposed |
| CI | GitHub Actions (repo is on GitHub) | proposed |
| Hosting | Web on Vercel; voice on Fly.io (US); managed Postgres (Neon) in US | ADR-0008 |

## Repository layout (target)

```
apps/
  web/            Next.js: marketing, auth, onboarding, dashboard, settings,
                  telephony webhooks, internal API
  voice/          Voice gateway (WebSocket media bridge) + background worker
packages/
  db/             Prisma schema, migrations, generated client, seed
  core/           Domain logic, framework-free: tenancy context, businesses,
                  booking engine, agent config → prompt/tools, tool registry,
                  messages, usage, integrations, crypto
  voice-providers/  Realtime AI adapters (gemini-live, openai-realtime) + audio codecs
  telephony/      Telephony adapters (telnyx, twilio): webhook verify, call control,
                  number search/purchase
  config/         Shared tsconfig, eslint, env schema (zod)
```

Rule: `apps/*` depend on `packages/*`; packages never import from apps; `core` has no
Next.js or `ws` imports, so it is unit-testable and shared by both apps.

## Modules & responsibilities *(required)*

- `apps/web` — all human-facing UI and HTTP:
  - auth pages, the onboarding wizard, the dashboard (calls, bookings, follow-ups),
    and settings (business, hours, services, booking fields, agent, numbers,
    integrations, team);
  - the **telephony inbound webhook**: verifies the signature, resolves number →
    business, creates the `Call`, and returns "stream to gateway" instructions with a
    signed call token;
  - the **browser test-call token** endpoint (authenticated);
  - `src/proxy.ts` (Next 16's replacement for middleware) for optimistic auth
    redirects only. Real authorization happens in the data access layer.
- `apps/voice` — one process per instance that:
  - accepts WebSocket media from the telephony provider and from browser test calls;
  - verifies the signed call token;
  - opens a realtime AI session through `voice-providers`, built from `AgentConfig`;
  - transcodes audio (phone μ-law 8 kHz ↔ provider PCM rates);
  - executes tools in-process via `core` under the call's tenant context;
  - persists `CallEvent`s and meters usage;
  - plays a fallback on failure and drains calls on deploy;
  - runs `pg-boss` jobs (post-call summary, email notifications, retention).
- `packages/core` — business rules:
  - `TenantContext` (who/which business) required by every repository function;
  - booking engine (availability in the business timezone, capacity, atomic booking);
  - agent builder (prompt + enabled tool declarations from config);
  - tool registry (zod-validated inputs, `{ ok }` results);
  - message/follow-up service, usage metering;
  - integration connectors with encrypted credentials.
- `packages/db` — single Prisma schema and migrations for both apps.
- `packages/voice-providers` — `RealtimeVoiceProvider` interface: `connect(config)`,
  `sendAudio`, `onAudio`, `onToolCall` / `sendToolResult`, `onTranscript`,
  `interrupt`, `close`, usage reporting. Implementations: Gemini Live, then OpenAI
  Realtime.
- `packages/telephony` — `TelephonyProvider` interface: `verifyWebhook`,
  `answerAndStream(callToken, gatewayUrl)`, `hangup`, `searchNumbers`, `buyNumber`,
  `releaseNumber`, `parseMediaFrame` / `buildMediaFrame`.

## Data flows

### Inbound phone call

```mermaid
sequenceDiagram
  participant Caller
  participant Carrier as Telephony provider
  participant Web as apps/web (webhook)
  participant Voice as apps/voice (gateway)
  participant AI as Realtime AI
  participant DB as Postgres
  Caller->>Carrier: dials Ello number (or forwarded business number)
  Carrier->>Web: inbound-call webhook (signed)
  Web->>DB: resolve PhoneNumber → Business, create Call
  Web-->>Carrier: answer + stream to wss://voice/...?token=signed(callId,businessId)
  Carrier->>Voice: WebSocket media (μ-law 8 kHz)
  Voice->>DB: load AgentConfig, services, fields
  Voice->>AI: open session (prompt, tools, voice)
  loop conversation
    Carrier->>Voice: caller audio → transcode → AI
    AI->>Voice: audio → transcode → Carrier
    AI->>Voice: tool call
    Voice->>DB: core tool (tenant-scoped), CallEvent
    Voice->>AI: tool result
  end
  Voice->>DB: Call ended, outcome, UsageRecord
  Voice->>Voice: enqueue summary + notification jobs
```

### Browser test call

The dashboard asks `apps/web` for a short-lived signed token for an authenticated
member's business. The browser connects to the same gateway endpoint with PCM audio.
There is one code path for phone and browser. The demo's browser→Gemini direct
connection and `/api/tools/execute` are removed.

### Booking (tool `create_booking`)

The tool's input is validated against the business's `BookingFieldDefinition`s. A
transaction takes a per-business advisory lock, re-checks capacity for the slot, and
upserts `Customer` by `(businessId, phoneE164)`. It then inserts an `Appointment`
with a human-readable reference and writes a `CallEvent`. Only then does it return
`{ ok: true, reference }`. The agent may only confirm after `ok: true`.

## Database *(if applicable)*

PostgreSQL. Schema and migrations live in `packages/db/prisma`. All times are stored
in UTC; wall-clock hours (`"HH:MM"`) are interpreted in `Business.timezone`. Money is
stored as integer cents plus `Business.currency` (`USD`).

Core entities (target; field lists are indicative):

- **Auth (Better Auth-managed):** `User`, `Session`, `Account`, `Verification`,
  `Organization`, `Member`, `Invitation`. `Organization` maps 1:1 to `Business`.
- `Business` — name, slug, timezone, address, contact phone, about, currency,
  status (`DRAFT` | `LIVE` | `SUSPENDED`), booking settings (slot interval, lead time,
  max days ahead, concurrent capacity).
- `AgentConfig` — businessId, agent name, voice, language, greeting, disclosure text,
  knowledge (free text/FAQ), enabled tools, AI provider + model, version. Every
  saved change is versioned, and each `Call` records the version it used.
- `OpeningHour` (weekday, open, close, closed), `ClosureDate` (date, reason).
- `Service` — name, description, duration, price cents (optional), active, order.
- `BookingFieldDefinition` — key, label, type (`text`|`phone`|`email`|`number`|
  `select`|`date`|`longtext`), required, options, order, optional service scope.
  Name and phone are built-in fields; everything vertical-specific (e.g. vehicle
  registration) is a custom field.
- `Customer` — name, `phoneE164`, email; unique `(businessId, phoneE164)`.
- `Appointment` — customer, service, `startsAt`/`endsAt` (UTC), status, `reference`
  (unique per business), `fieldValues` (JSONB, validated against definitions),
  source (`PHONE`|`WEB_TEST`|`STAFF`), callId.
- `PhoneNumber` — e164, provider, providerNumberId, status, businessId; plus
  `forwardedFromE164` for numbers the business forwards to us.
- `Call` — provider call id, from, to, forwardedFrom, timestamps, outcome
  (`IN_PROGRESS`|`INFO`|`BOOKED`|`MESSAGE_TAKEN`|`ABANDONED`|`FAILED`), summary,
  agentConfigVersion, AI provider/model.
- `CallEvent` — callId, sequence, type (`transcript`|`tool_call`|`tool_result`|
  `state`|`error`), role, payload JSONB, timestamp. Replaces `CallTurn`.
- `FollowUp` — businessId, callId, customer, reason, status (`OPEN`|`DONE`),
  assignee, notifiedAt.
- `UsageRecord` — businessId, callId, kind (telephony seconds, AI input/output audio
  seconds or tokens), quantity, estimated cost in micro-dollars.
- `Integration` — type, config JSONB, `credentialsEncrypted`, status, last error.
- `AuditLog` — businessId, actor, action, target, before/after, timestamp.

Indexes: every tenant table leads with `businessId`. Unique `(businessId, reference)`
on appointments and unique `e164` on phone numbers.

Migration from the demo: the dealership schema is replaced. The demo data is
dev-only. Resetting the dev database is a **destructive operation and needs your
explicit approval** at that part. A US sample business seed replaces AutoCare Motors.

## External integrations *(if applicable)*

| Service | Use | Access |
| --- | --- | --- |
| Telephony (Telnyx first) | Numbers, inbound call webhooks, bidirectional media WebSocket | `packages/telephony` adapter; webhook signatures verified |
| Gemini Live | Realtime speech-to-speech + tool calling | `packages/voice-providers`, server-side API key only |
| OpenAI Realtime | Second provider for evaluation | same interface |
| Email (Resend proposed) | Staff notifications, invites, auth emails | `core` notification service via job queue |
| Sentry | Errors from both apps | SDKs; PII scrubbing on |
| Business systems | Inventory/CRM/calendar lookups | `core/integrations`: generic REST connector + bespoke connectors |

**Gemini data-use caveat:** free-tier and consumer-plan API usage may come with
different data-use terms from paid tiers. Before real caller data flows, the account
must be on terms suitable for customer PII (paid API tier or Vertex AI). This is
tracked as a launch gate.

## Authentication & authorization *(if applicable)*

- **Identity:** Better Auth, email + password with email verification, plus Google
  sign-in. Sessions live in the database, with HttpOnly, Secure, SameSite=Lax
  cookies.
- **Tenancy:** the organization plugin. A user can belong to several businesses and
  has one active business per session. Roles: `owner`, `admin`, `staff`.
- **Enforcement:** a server-only data access layer in `core`. Every function requires
  a `TenantContext { businessId, userId?, role, actor: 'user' | 'call' | 'system' }`
  and adds `businessId` to every query. Pages and server actions build the context
  from the session (`requireMember(role)`). The voice gateway builds it from the
  verified call token. `proxy.ts` only does optimistic redirects. A lint rule and
  tests guard against raw tenant-table queries outside the data layer.
- **Machine boundaries:** telephony webhooks are verified by provider signature. The
  gateway accepts only signed, short-lived (≤ 60 s to connect), single-use call tokens
  (HMAC/JWT with a shared secret). There are no public tool-execution endpoints.
- **Platform operator:** a separate `platformRole` on `User`, checked for
  `/admin` routes (later part).

## Deployment *(if applicable)*

- **Environments:** local (Docker Postgres), preview (per-PR web deploys + shared
  staging DB/gateway), staging, production. All US region.
- **Web:** Vercel (Next.js 16 native). **Voice:** Fly.io machines in a US region,
  autoscaled on active calls. On shutdown the gateway stops accepting new calls and
  lets active calls finish, up to a drain timeout. **DB:** Neon (pooled
  `DATABASE_URL` for apps, `DIRECT_URL` for migrations — the current setup already
  supports this split).
- **Release:** CI runs lint, typecheck, unit/integration tests and builds. Migrations
  run as a separate, explicit deploy step, not inside `next build` (today's build
  script migrates and seeds; that is removed). Production deploys and production
  migrations require explicit approval (per `30-risk-and-approval`).
- **Secrets:** host secret stores only; env validated at boot with zod (fail fast with
  a clear message, not at module import). No secrets in the repo; `.env.example` is
  kept current.

## Cross-cutting concerns *(optional)*

- **Configuration & secrets:** a typed env schema per app in `packages/config`.
  Integration credentials are encrypted with AES-256-GCM using a key from env
  (`ENCRYPTION_KEY`, versioned for rotation).
- **Error handling & logging:** domain errors are typed results (`{ ok: false, code,
  message }`), never thrown across the tool boundary. Logs are structured JSON with
  `callId` / `businessId` correlation. Logs never include secrets, full transcripts or
  raw audio. Sentry captures exceptions with PII scrubbed.
- **Call resilience:** each turn has an AI watchdog (no audio within N seconds means
  a filler, then fallback) and each tool has a timeout (default 4 s, then a spoken
  apology). If the provider disconnects, the call plays a fallback message and a
  `FollowUp` is created so no caller is lost.
- **Time:** all availability maths goes through one `core/time` module using the
  business timezone, with DST tests.
- **Usage & cost:** the gateway writes `UsageRecord`s at call end from provider usage
  reports. Unit prices live in config, so cost estimates are visible per business.
- **Validation:** zod schemas for every webhook, server action, tool input and env.
- **Rate limiting:** on auth endpoints and test-call tokens, plus a concurrent-calls
  cap per business.
- **Audit:** config changes (agent, hours, services, fields, numbers, integrations,
  members) write an `AuditLog`.
- **Privacy:** recording is off by default (transcripts only), with a configurable
  retention window (default 90 days, as a job). An AI disclosure line is in the
  default greeting.
- **Accessibility & responsive:** dashboard and onboarding meet WCAG AA basics and
  work from 360 px upward.

## Key trade-offs & decisions *(required)*

- Monorepo with two deployables (web + voice) instead of one app with a custom
  server → `decisions/ADR-0001-repo-structure.md`
- Own voice gateway on raw media streams instead of a managed voice-agent platform →
  `decisions/ADR-0002-voice-runtime.md` *(accepted)*. Wozena’s production app is a
  Retell wrap (in-app `retellModel`, “purchase through Retell”, platform-managed
  voice-engine key). Ello does not follow that path for v1.
- Telnyx first behind a telephony adapter, Twilio as fallback →
  `decisions/ADR-0003-telephony-provider.md` *(accepted)*
- Provider-agnostic realtime AI interface; Gemini Live first →
  `decisions/ADR-0004-realtime-ai-provider.md`
- Better Auth + organizations for identity and tenancy membership →
  `decisions/ADR-0005-auth.md` *(accepted)*
- Shared-schema multi-tenancy enforced in a data access layer →
  `decisions/ADR-0006-multi-tenancy.md`
- Generic booking: field definitions + validated JSONB values, capacity-based diary →
  `decisions/ADR-0007-generic-booking-model.md`
- Vercel (web) + Fly.io (voice) + Neon (Postgres), US region →
  `decisions/ADR-0008-hosting.md`

## Assumptions, risks & tech debt *(optional)*

- Phone-line latency and audio quality are unproven. — impact: core experience ·
  mitigation: Part 5 starts with a time-boxed spike on a real number before building
  the rest.
- Gemini Live over 8 kHz phone audio may perform worse than in the browser. —
  mitigation: the provider interface plus the OpenAI Realtime adapter (Part 9) and a
  side-by-side evaluation.
- Two deployables add operational overhead for a small team. — mitigation: shared
  packages, one CI workflow, Fly config in repo; still far less than running a media
  stack.
- The `pg-boss` worker sharing the voice process could compete with live audio for
  CPU. — mitigation: low job volume at pilot scale; split into a separate process
  group if metrics show contention.
- Capacity-based diary (N concurrent bookings) does not model individual staff or
  bays. — mitigation: accepted for v1; a `Resource` model can be added without
  breaking appointments.
- Demo debt to retire: unauthenticated write routes, browser-held AI sessions, local
  timezone maths, migrate+seed inside `build`, stock README, unused turn-based routes
  (removal assumed — PRD open question).
- Later (not v1): outbound dialer, contact/DNC store, campaign engine, automations,
  and SMS via **Texta**. Do not add those tables in Part 2 “just in case”; add them
  when L1–L3 are authorized.

## Related documents

`PRD.md` · `REPOSITORY_OVERVIEW.md` · `IMPLEMENTATION_PLAN.md` ·
`COMPETITIVE_RESEARCH.md` · `.aies/decisions/` · `.aies/features/`
