# Implementation Plan — Ello

> Feature-based, incremental plan. Implement **only the currently authorized part**.
> Detailed acceptance criteria live in `.aies/features/*.md`; parts reference them.
> **Status:** APPROVED by the owner (2026-12-09), with ADR-0002, 0003 and 0005
> accepted. Part 1 completed 2026-12-09. **No further part is authorized.**

## Approach *(required)*

Foundations first, then the shortest path to **a real phone call answered by a
configurable, multi-tenant agent**. Productise onboarding and the dashboard around
that, then add integrations, a second AI provider and launch hardening. Production
qualities (tenant isolation, validation, tests, CI, logging) are built into each part,
not bolted on at the end. Real-phone risk is retired early with a time-boxed spike at
the start of Part 5. Each part leaves the app working.

Milestones:
- **M1 — Real call (end of Part 5):** a seeded business answers real US phone calls
  and books appointments.
- **M2 — Pilot-ready (end of Part 7):** businesses can self-onboard and run their
  phone line day to day.
- **M3 — Launch (end of Part 10):** integrations, provider choice, hardening, prod.

Size guide: S ≈ 1–3 days · M ≈ 3–7 days · L ≈ 1–2 weeks (one developer + agent; rough).

## Status legend
`[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked / awaiting approval

---

### Part 1 — Foundation: monorepo, quality gates, demo preserved  `[x]`  · M
- **Outcome:** the repo is restructured into `apps/web`, `apps/voice` (stub),
  `packages/{db,core,config}`, with CI and a test harness. The existing demo still
  works unchanged from the user's point of view.
- **Included features:** platform foundation (cross-cutting; no feature spec)
- **Dependencies:** none
- **Work:**
  - npm workspaces; move `src/` → `apps/web`, Prisma → `packages/db`, domain
    logic in `src/lib` → `packages/core` (behaviour-preserving moves only).
  - Pin Node 22 (`.nvmrc`, `engines`); a typed env schema with zod that validates
    at startup instead of at module import (fixes `gemini.ts` import-time throw).
  - Vitest with a disposable Postgres (Docker Compose locally, service container in
    CI); first tests on the existing slot/booking logic (characterisation tests).
  - GitHub Actions: install, lint, typecheck, test, build per workspace.
  - Take migrate + seed out of `npm run build`; separate `db:deploy` script.
  - Replace the stock README with real setup instructions.
- **Acceptance criteria:**
  - [x] `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` pass locally
    (2026-12-09). GitHub Actions workflow added; not yet run on a PR.
  - [x] `/`, `/receptionist`, `/dashboard` load as before. Live call reaches
    "Listening" (`POST /api/calls` and `POST /api/live/token` 200). A full spoken
    booking was not completed in the automated browser.
  - [x] Characterisation tests cover slot generation, overlap and booking creation
    (10 tests in `packages/core`).
  - [x] Build no longer touches the database (`next build` only).
- **Verification:**
  - [ ] CI run green on a PR; clean-clone setup following the new README.
  - [x] Browser: home, dashboard (AutoCare Motors), receptionist; Answer call → Listening.
- **Risks:** large file moves can break imports/paths (mitigation: moves only, no
  logic changes, tests first). Medium risk; reversible via git.

### Part 2 — Multi-tenant data model & generic booking engine  `[ ]`  · L
- **Outcome:** the database and `core` model any business. A booking engine with
  configurable fields, capacity, and timezone-correct availability. Tenant-scoped data
  layer. US sample business seed.
- **Included features:** booking-system (engine), business-onboarding (data only)
  — `.aies/features/booking-system.md`, `.aies/features/business-onboarding.md`
- **Dependencies:** Part 1
- **Work:** new schema per `ARCHITECTURE.md` (Business, AgentConfig, OpeningHour,
  ClosureDate, Service, BookingFieldDefinition, Customer, Appointment, PhoneNumber,
  Call, CallEvent, FollowUp, UsageRecord, AuditLog); `TenantContext` data layer;
  `core/time`; availability + atomic booking; demo tools/prompt rewired to the generic
  model for the seeded business.
- **Acceptance criteria:** booking-system criteria B1–B8; isolation criterion O5.
- **Verification:**
  - [ ] Unit tests: availability incl. DST transitions, closures, lead time, capacity.
  - [ ] Integration tests: concurrent bookings for the last slot → exactly one wins;
    cross-tenant reads/writes rejected.
  - [ ] Demo browser call books against the new model.
- **Risks:** **resetting the dev database is destructive → explicit approval required
  before running it.** Schema design is hard to change later (review before migrate).

### Part 3 — Authentication, teams & tenant-scoped dashboard  `[ ]`  · M
- **Outcome:** users sign up, verify email, create/join a business, invite staff.
  The existing dashboard becomes authenticated and shows only the active business's
  calls and bookings. Demo's open write endpoints are closed.
- **Included features:** business-onboarding (accounts, roles),
  business-dashboard (access) — `.aies/features/business-onboarding.md`,
  `.aies/features/business-dashboard.md`
- **Dependencies:** Part 2; ADR-0005 approved
- **Acceptance criteria:** onboarding O1–O5; dashboard D1.
- **Verification:**
  - [ ] Integration tests for role checks on every server action/route.
  - [ ] Playwright: sign up → verify → create business → invite → staff login.
  - [ ] Security checklist (auth/authorization sections) completed.
- **Risks:** session handling under Cache Components (follow the Next 16 auth guide).

### Part 4 — Voice gateway & config-driven agent (browser test calls)  `[ ]`  · L
- **Outcome:** `apps/voice` runs AI sessions server-side. The agent's prompt and tools
  are generated from the business's config. Tools run in-process under tenant context.
  Every event is persisted. Logged-in members can place a browser test call. The
  demo's browser-to-Gemini path, `/api/live/token` and `/api/tools/execute` are
  removed.
- **Included features:** ai-voice-agent, agent-tools —
  `.aies/features/ai-voice-agent.md`, `.aies/features/agent-tools.md`
- **Dependencies:** Parts 2–3
- **Acceptance criteria:** ai-voice-agent V1–V6 (V3 browser part only); agent-tools
  T1–T7.
- **Verification:**
  - [ ] Unit tests: prompt/tool builder per config; tool input validation; outcome
    rules (BOOKED never downgraded).
  - [ ] Integration test with a fake provider adapter driving a scripted call
    (books, takes a message, ends).
  - [ ] Manual browser test call against Gemini Live; latency noted.
- **Risks:** moving audio server-side adds a hop (measure); Gemini Live session
  limits and reconnection.

### Part 5 — Telephony: real US numbers & forwarded calls  `[ ]`  · L
- **Outcome:** a seeded business has a real US number; calls (direct or forwarded)
  are answered by its agent, with fallback on failure and usage metered.
  **Milestone M1.**
- **Included features:** telephony — `.aies/features/telephony.md`
- **Dependencies:** Part 4; ADR-0002 and ADR-0003 approved; provider account (owner)
- **Work:** **starts with a 1–2 day spike**: one number, media stream → gateway →
  Gemini, measure latency/interruptions over a real phone. If it fails badly, stop
  and revisit ADR-0002 (managed platform fallback) before continuing. Then the
  adapter, webhook verification, routing, μ-law transcoding, fallback, usage,
  staging deploy of web + voice.
- **Acceptance criteria:** telephony P1–P8; ai-voice-agent V3 (phone).
- **Verification:**
  - [ ] Unit tests: webhook signature verification, codec round-trip, routing.
  - [ ] Manual calls from 2+ US carriers, direct and forwarded; latency recorded.
  - [ ] Kill the AI mid-call → fallback message + follow-up created.
- **Risks:** buying numbers costs money (small; owner approves the account);
  real-phone latency (spike); carrier forwarding differences.

### Part 6 — Self-serve onboarding & business settings  `[ ]`  · L
- **Outcome:** a new business completes a guided setup (details, hours, services,
  booking fields, agent persona) and gets a number or forwarding instructions. It then
  places a test call and goes live, with no operator help.
- **Included features:** business-onboarding (wizard), booking-system (config UI),
  telephony (number purchase UI), ai-voice-agent (persona UI)
- **Dependencies:** Parts 3–5
- **Acceptance criteria:** onboarding O6–O9; booking-system B9; telephony P9.
- **Verification:**
  - [ ] Playwright: sign up → wizard → number → test call token issued → go live.
  - [ ] Responsive check (360 px, tablet, desktop) via `responsive-verification`.
  - [ ] Audit log entries for each config change.
- **Risks:** onboarding UX quality drives the 15-minute success metric; usability
  test with 2–3 real business owners.

### Part 7 — Dashboard operations, follow-ups & notifications  `[ ]`  · M
- **Outcome:** staff can work the phone line daily: call list/filter/detail with
  transcript and actions, booking management (reschedule/cancel/block time),
  follow-up queue, email notifications, post-call summaries. **Milestone M2.**
- **Included features:** business-dashboard, booking-system (staff actions)
- **Dependencies:** Parts 3–6
- **Acceptance criteria:** dashboard D2–D8; booking-system B10.
- **Verification:**
  - [ ] Integration tests for job processing (summary, email) with retries.
  - [ ] Playwright: open call → resolve follow-up; reschedule booking.
  - [ ] Responsive + accessibility check on dashboard pages.
- **Risks:** email deliverability (domain setup: SPF/DKIM).

### Part 8 — Integrations framework & first connector  `[ ]`  · M
- **Outcome:** admins connect an external system; the agent can look things up in it
  mid-call (e.g. inventory), with encrypted credentials and graceful failure.
- **Included features:** integrations — `.aies/features/integrations.md`
- **Dependencies:** Part 4 (tools), Part 6 (settings UI)
- **Acceptance criteria:** integrations I1–I6.
- **Verification:**
  - [ ] Unit tests: encryption round-trip, response mapping, timeout handling.
  - [ ] Integration test against a mock HTTP server; manual call asking for stock.
- **Risks:** pilot customers' real systems are unknown (PRD open question) — the
  generic REST connector comes first; bespoke connectors only for named pilots.
  SSRF via user-supplied URLs (block private ranges).

### Part 9 — Second AI provider & evaluation  `[ ]`  · M
- **Outcome:** OpenAI Realtime adapter. Per-business provider selection (operator-
  only). A repeatable evaluation of latency, cost/min, tool accuracy and phone audio
  quality, used to set the default provider.
- **Included features:** ai-voice-agent (V7)
- **Dependencies:** Part 5
- **Acceptance criteria:** ai-voice-agent V7; evaluation report in
  `.aies/decisions/` (new ADR choosing the default).
- **Verification:**
  - [ ] Same scripted scenarios run on both providers over real phone calls.
- **Risks:** API cost during evaluation (small, owner-approved budget).
- *Can run in parallel with Parts 6–8 after Part 5.*

### Part 10 — Launch hardening & production  `[ ]`  · M
- **Outcome:** the platform is safe to put real customers' callers on. **Milestone M3.**
- **Included features:** cross-cutting NFRs from `PRD.md`; platform operator view (basic)
- **Dependencies:** Parts 1–8 (9 recommended)
- **Work:** Sentry + alerting; rate limits; concurrent-call caps; retention job;
  recording opt-in with consent disclosure; AI-provider terms suitable for PII
  (Gemini paid tier/Vertex or chosen provider); backups/restore drill; load test
  (e.g. 20 concurrent calls); staging → production pipeline; basic operator admin
  (tenants, numbers, usage); `aies-release-check`.
- **Acceptance criteria:**
  - [ ] Error alerts reach the owner within 5 minutes of a gateway failure.
  - [ ] 20 concurrent test calls without degradation beyond the latency target.
  - [ ] Restore from backup verified on staging.
  - [ ] Security checklist complete; dependency audit clean or triaged.
- **Verification:** `aies-release-check`; load test report; restore drill.
- **Risks:** **production deploy, production DB migration and secrets setup are
  high-risk — each needs explicit approval.**

### Optional spike S1 — Phone-app call bridge (testing only)  `[ ]`  · S, time-boxed
- **Outcome:** a yes/no answer on whether an Android device can bridge cellular call
  audio to the gateway for testing. **Not recommended** now: forwarding already gives
  a cheap test path. Run only if the owner asks.

---

## Cross-cutting verification *(applies to every part)*
- [ ] Lint, typecheck, tests and build pass in CI
- [ ] New server inputs validated with zod; tenant context required for data access
- [ ] Relevant `SECURITY_CHECKLIST.md` sections reviewed
- [ ] `PROJECT_STATUS.md` updated; ADR added for any new consequential decision
- [ ] No secrets, transcripts or PII in logs

## Open questions & plan-level risks *(optional)*
- [x] ADR-0002 own voice gateway — accepted 2026-12-09.
- [x] ADR-0003 Telnyx first — accepted 2026-12-09; owner creates the account before Part 5.
- [x] ADR-0005 Better Auth — accepted 2026-12-09.
- [ ] PRD open items (Spanish, recording, SMS timing, pilot systems, old routes, demo
  data) — defaults in PRD apply unless changed; none block Part 1.
- Risk: real-phone experience is worse than the browser demo — mitigation: Part 5
  spike, with the ADR-0002 fallback.
- Risk: scope creep before M1 — mitigation: no new features until a real call works.

## Related documents
`PRD.md` · `ARCHITECTURE.md` · `.aies/features/` · `.aies/decisions/` ·
`PROJECT_STATUS.md` · `TESTING_PLAN.md` · `SECURITY_CHECKLIST.md`
