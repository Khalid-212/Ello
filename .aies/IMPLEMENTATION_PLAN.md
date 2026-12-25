# Implementation Plan — Ello

> Feature-based, incremental plan. Implement **only the currently authorized part**.
> Detailed acceptance criteria live in `.aies/features/*.md`; parts reference them.
> **Status:** APPROVED by the owner (2026-12-09), with ADR-0002, 0003 and 0005
> accepted. Parts 1–5 completed 2026-12-10 (M1 live PSTN still owner-blocked).
> **No further part is authorized.** Part 6a was authorized 2026-12-19 and
> built. Part 6b Public Line was authorized 2026-12-20 and built. The rest of
> Part 6 was authorized 2026-12-25 and built: number setup, test call, go live,
> and the setup checklist. Custom booking fields, extra persona wizard steps,
> vertical presets, real number purchase, and O9 stay out of that pass.
> Signed-in landing/auth was authorized and built 2026-12-22. AI writing help
> was authorized and built 2026-12-22. Cafe menu was authorized and built
> 2026-12-22. Line sharing was authorized and built 2026-12-22.
> **v0.3 note (2026-12-09):** Wozena trial recorded in `COMPETITIVE_RESEARCH.md`.
> Parts 1–10 are unchanged in scope. UX details added to Parts 6–7. A later
> horizon (outbound + Texta SMS) is listed after Part 10 and is **not** authorized.
> **v0.4 (2026-12-11) — re-sequenced by the owner:** Retell is the voice engine
> (ADR-0009) and outbound campaigns are the next major work. New **Part R** and
> **Part C** come before Part 6. L1 and L2 are folded into Part C. Part 9 (second
> AI provider) is dropped; Retell covers model choice. Part 5's spike and the
> own-gateway follow-ups are superseded. **Part R is authorized and in progress
> (2026-12-11); Part C authorized and in progress (2026-12-14).**

### Part R — Retell voice engine  `[~]`  · M
- **Status 2026-12-11:** code built and unit-tested against a fake Retell; not yet
  run against the real Retell API (waiting for the owner's API key and a public
  tunnel). Built: `packages/core/src/retell.ts` (agent/LLM sync with a config
  hash, Gemini→JSON-Schema tool conversion, Retell `end_call`, signed tenant
  resolution by `agent_id`, transcript/outcome/usage webhooks, web calls);
  routes `/api/retell/{web-call,tools,webhook,calls/[id]}`; `RetellCall` on the
  Line page (English; Amharic falls back to the gateway); `Business.retell*`
  columns and `UsageKind.VOICE_AGENT_SECONDS`. Phone numbers: bought through
  Retell instead of Telnyx SIP (ADR-0009 amendment). Rate limiting on the tool
  endpoint is not built yet.
- **Outcome:** inbound and browser test calls run on Retell instead of the own
  gateway, with the same business config, tools, records and dashboard.
- **Dependencies:** Parts 1–5; Retell account + API key and funded Telnyx (owner)
- **Work:** voice-engine adapter in `packages/core`; create/update a Retell agent
  from `AgentConfig`; tool endpoints as Retell custom functions (signature
  verification, rate limits, `TenantContext`); `call_started`/`call_ended`/
  `call_analyzed` webhooks → `Call`, `CallEvent`, usage; Telnyx ↔ Retell SIP for
  inbound; Retell web call for the Line page; `apps/voice` kept but not deployed.
- **Acceptance criteria:** existing V1–V6 and T1–T7 behaviour holds on Retell;
  unsigned or replayed webhooks rejected; a real inbound call books an appointment.
- **Verification:** unit tests for signature checks and webhook mapping; scripted
  tool tests; manual real calls from 2+ carriers.
- **Risks:** tools become public endpoints; transcripts with a third party (DPA).

### Part C — Contacts, consent & outbound campaigns  `[~]`  · L
- **Outcome:** a business imports contacts from a Texta CSV, filters a segment,
  writes an offer, and runs an AI calling campaign with outcomes on the desk and an
  outcomes/opt-out CSV for Texta.
- **Dependencies:** Part R; TCPA legal review before any live campaign (owner)
- **Texta CSV:** Texta is a separate product; the owner exports CSVs from Texta
  and imports them into Ello. Part C starts by defining the import format
  (columns, phone normalisation, consent fields). Most Texta contacts have only a
  phone number, so `name` is optional; Texta loyalty forms may add names later.
  First target business: a kids' hair salon (answering + booking, then offers).
- **Work:** Contact, ConsentRecord, DncEntry, Campaign, CampaignContact models;
  CSV import with validation and consent columns; segment filters; campaign wizard
  (offer, script, from-number, schedule, retries, concurrency); compliance gate per
  dial (consent, DNC, local calling hours, opt-outs); Retell batch/outbound calls
  with per-contact variables; voicemail handling; in-call opt-out tool; outcome
  export CSV.
- **Done so far (2026-12-14):** Prisma models; Texta CSV format
  (`.aies/features/texta-csv-import.md`); parse/import + compliance gate
  (`canPlaceOutboundCall`); Contacts page; campaign wizard (offer, script,
  from-number, 8am–9pm window, retries, concurrency, tag/consent segment);
  per-dial gate; fake Retell outbound with per-contact variables; voicemail
  retries; in-call `opt_out` (DNC + revoked consent); outcome CSV export;
  campaign outcomes on the desk. **Not done:** live Retell dials. They stay
  off unless `OUTBOUND_DIALS_ENABLED=1` after a TCPA review and explicit
  owner approval.
- **Acceptance criteria:** no call is placed to a contact without stored consent,
  on a DNC list, or outside 8am–9pm local; an opt-out on a call blocks all future
  calls and appears in the export; outcomes recorded for every attempt.
- **Verification:** unit tests for the compliance gate (time zones, DST, DNC,
  consent); integration test with a fake Retell; Playwright campaign wizard.
- **Risks:** **TCPA exposure** — high risk; first live campaign needs explicit
  owner approval after legal review. Caller-ID spam labelling at volume. Live
  dialing remains gated until that approval.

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

### Part 2 — Multi-tenant data model & generic booking engine  `[x]`  · L
- **Outcome:** the database and `core` model any business. A booking engine with
  configurable fields, capacity, and timezone-correct availability. Tenant-scoped data
  layer. US sample business seed.
- **Included features:** booking-system (engine), business-onboarding (data only)
  — `.aies/features/booking-system.md`, `.aies/features/business-onboarding.md`
- **Dependencies:** Part 1
- **Work:** new schema per `ARCHITECTURE.md` (Business, AgentConfig including a
  first-line greeting field separate from the system prompt, OpeningHour,
  ClosureDate, Service, BookingFieldDefinition, Customer, Appointment, PhoneNumber,
  Call with structured outcome fields, CallEvent, FollowUp, UsageRecord, AuditLog);
  `TenantContext` data layer; `core/time`; availability + atomic booking; demo
  tools/prompt rewired to the generic model for the seeded business. Do **not** add
  campaign/contact-CRM/DNC tables in this part.
- **Acceptance criteria:** booking-system criteria B1–B8; isolation criterion O5.
- **Verification:**
  - [x] Unit tests: availability incl. DST transitions, closures, lead time, capacity
    (31 Vitest tests in `packages/core`, 2026-12-09).
  - [x] Integration tests: concurrent last-slot → one `ok` and one `SLOT_TAKEN`;
    cross-tenant reads/writes rejected (O5).
  - [x] Demo tool path books against the new model (`POST /api/tools/execute` →
    dashboard shows Maya Chen / ZP262 in America/Chicago). A full spoken Gemini
    Live booking was not completed in the automated browser.
- **Risks:** **resetting the owner's localhost:5432/ello database was not done**
  (still the old Dealership schema). Docker 5439 (`ello` + `ello_test`) was migrated.
  Schema design is hard to change later.

### Part 3 — Authentication, teams & tenant-scoped dashboard  `[x]`  · M
- **Outcome:** users sign up, verify email, create/join a business, invite staff.
  The existing dashboard becomes authenticated and shows only the active business's
  calls and bookings. Demo's open write endpoints are closed.
- **Included features:** business-onboarding (accounts, roles),
  business-dashboard (access) — `.aies/features/business-onboarding.md`,
  `.aies/features/business-dashboard.md`
- **Dependencies:** Part 2; ADR-0005 approved
- **Acceptance criteria:** onboarding O1–O5; dashboard D1.
- **Verification:**
  - [x] Integration tests for role checks on every server action/route.
  - [x] Playwright: sign up → verify → create business → invite → staff login.
  - [x] Security checklist (auth/authorization sections) completed.
- **Risks:** session handling under Cache Components (follow the Next 16 auth guide).
  Authenticated pages use `export const instant = false` / request-time session reads.
  Auth migration applied to Docker 5439 only; localhost:5432/ello was not migrated.

### Part 4 — Voice gateway & config-driven agent (browser test calls)  `[x]`  · L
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
  - [x] Unit tests: prompt/tool builder per config; tool input validation; outcome
    rules (BOOKED never downgraded).
  - [x] Integration test with a fake provider adapter driving a scripted call
    (books, takes a message, ends).
  - [ ] Manual browser test call against Gemini Live; latency noted.
- **Risks:** moving audio server-side adds a hop (measure); Gemini Live session
  limits and reconnection.

### Part 5 — Telephony: real US numbers & forwarded calls  `[x]`  · L
- **Outcome:** a seeded business has a real US number; calls (direct or forwarded)
  are answered by its agent, with fallback on failure and usage metered.
  **Milestone M1.** *Software path shipped 2026-12-10 (fake adapter + Telnyx
  adapter, webhook, routing, codec, drain, metering). M1 live PSTN, Telnyx
  account, number purchase, and staging deploy remain owner-blocked.*
- **Included features:** telephony — `.aies/features/telephony.md`
- **Dependencies:** Part 4; ADR-0002 and ADR-0003 approved; provider account (owner)
- **Work:** **starts with a 1–2 day spike**: one number, media stream → gateway →
  Gemini, measure latency/interruptions over a real phone. If it fails badly, stop
  and revisit ADR-0002 (managed platform fallback) before continuing. Then the
  adapter, webhook verification, routing, μ-law transcoding, fallback, usage,
  staging deploy of web + voice.
- **Acceptance criteria:** telephony P1–P8; ai-voice-agent V3 (phone).
  P9 is Part 6. P1/P4/P7 on a real carrier are unverified until Telnyx is funded.
- **Verification:**
  - [x] Unit tests: webhook signature verification, codec round-trip, routing.
  - [ ] Manual calls from 2+ US carriers, direct and forwarded; latency recorded.
  - [ ] Kill the AI mid-call → fallback message + follow-up created.
- **Risks:** buying numbers costs money (small; owner approves the account);
  real-phone latency (spike); carrier forwarding differences.

### Part 6a — Business catalog, setup wizard & settings  `[x]`  · L
- **Status 2026-12-20:** authorized 2026-12-19 and built. Spec:
  `.aies/features/business-catalog-setup.md`. Owner decisions: one offering list
  (bookable or information-only); mix allowed; prices are fixed, from, or after
  inspection; Create business becomes the wizard; setup reminder clears when
  location, hours, and at least one offering are saved; number purchase and
  go-live stay out of this slice. Null prices migrated to `AFTER_INSPECTION`.
  The wizard is resumable.
- **Outcome:** a new owner completes business details, location, hours, and
  offerings in a wizard, lands on the dashboard, and can edit the same facts in
  Settings. The agent uses that catalog. A temporary reminder above Notifications
  points at any missing required step and disappears when setup is complete.
- **Included features:** business-catalog-setup
- **Dependencies:** Parts 3–5
- **Acceptance criteria:** S1–S13 in the feature spec.
- **Verification:**
  - [x] Core tests for catalog rules, staff rejection, tenant isolation, and
    information-only booking rejection.
  - [x] Playwright auth: sign up → wizard → dashboard, Finish setup gone.
  - [x] Browser: reminder link, Settings editors, bookings price wording,
    360 / 768 / 1440 layout.
  - [ ] Playwright campaign spec still expects `1 can be called`; outside
    America/Chicago 8:00–21:00 the check returns waiting for calling hours.
  - [ ] Live Retell call after a catalog edit (S13).
- **Risks:** schema migration; existing create-business e2e; booking must refuse
  information-only items.

### Part 6b — Public Line  `[x]`  · M
- **Status 2026-12-20:** authorized and built. Spec:
  `.aies/features/public-line.md`. Owner decisions: public `/call/[slug]`; real
  bookings and messages; LIVE businesses only; signed-in `/receptionist` stays
  for DRAFT test calls; per-IP rate limit on public call start.
- **Outcome:** a caller can open a LIVE business Line without signing in and
  talk to the agent, like a phone call. Members still test from the console.
- **Included features:** public-line
- **Dependencies:** Parts 3–5, Part R
- **Acceptance criteria:** L1–L8 in the feature spec.
- **Verification:**
  - [x] Core tests for LIVE-only slug lookup, tenant binding, take-message, and
    per-IP rate limit.
  - [x] Playwright: signed-out LIVE public page; DRAFT/unknown stay closed;
    `/receptionist` still redirects; signed-in Line still opens.
  - [x] Browser: LIVE `/call/riverside-auto` and DRAFT unavailable page at
    360 / 768 / 1440.
  - [ ] Live Retell audio on the public Line was not placed.
- **Risks:** public paid Retell sessions; public booking writes; slug guessing
  equals a public phone number.

### Signed-in landing and auth pages  `[x]`  · S
- **Status 2026-12-22:** authorized and built. Spec:
  `.aies/features/signed-in-entry.md`. A signed-in visitor still sees the
  landing page, with Open desk instead of Sign in / Get started. `/sign-in`
  and `/sign-up` redirect to the desk.
- **Outcome:** after login, the marketing page and auth forms no longer invite
  a second sign-in.
- **Acceptance criteria:** A1–A6 in the feature spec.

### AI writing help  `[x]`  · S
- **Status 2026-12-22:** authorized and built. Spec:
  `.aies/features/ai-writing-assist.md`. Offering description, About, campaign
  offer, and campaign script have Draft with AI / Fix with AI. The owner still
  saves. Tests use a fake writer.
- **Outcome:** an owner can draft or clean those writing fields before saving.
- **Acceptance criteria:** W1–W7 in the feature spec.

### Cafe and restaurant menu  `[x]`  · S
- **Status 2026-12-22:** authorized and built. Spec:
  `.aies/features/cafe-menu.md`. Settings has a menu toggle, off by default.
  When it is on, information-only items appear under Menu and bookable items
  stay in Offerings. The agent still uses `list_services`.
- **Outcome:** a cafe or restaurant can keep a menu of information-only items
  without a second catalog.
- **Acceptance criteria:** M1–M7 in the feature spec.
- **Verification:** catalog unit tests; Playwright enable/add/disable; browser
  owner, staff, and 375 / 768 / 1024 / 1440 Settings checks. Migration
  `20261222100000_business_menu_enabled` applied on Docker 5439 only.

### Share the public Line  `[x]`  · S
- **Status 2026-12-22:** authorized and built. Spec:
  `.aies/features/share-public-line.md`. The Line page shows Copy link for a
  `LIVE` business. `DRAFT` and `SUSPENDED` say the public link is not ready.
- **Outcome:** a member can copy `/call/[slug]` from the signed-in Line and
  send that URL to a caller.
- **Acceptance criteria:** S1–S7 in the feature spec.
- **Verification:** `publicLineShare` unit tests; Playwright DRAFT not-ready
  and LIVE copy; browser DRAFT/LIVE Line at 375 / 768 / 1024 / 1440.
- **Risks:** copied URL is a public caller link, same as sharing a phone
  number.

### Part 6 — Self-serve onboarding & business settings  `[~]`  · L
- **Status 2026-12-25:** rest of Part 6 authorized and built. Spec:
  `.aies/features/go-live.md`. Owner decisions: LIVE does not require a phone
  number; number UI uses the fake adapter; custom booking fields, extra persona
  wizard steps, vertical presets, real Retell/Telnyx purchase, live forwarding
  verification, and O9 stay out of this pass.
- **Outcome:** a new business completes a guided setup (details, hours, services,
  booking fields, agent persona) and gets a number or forwarding instructions. It then
  places a test call and goes live, with no operator help. A persistent setup
  checklist (configure agent → test call → number → go live) stays visible until
  done. First-line greeting is its own field. Optional vertical presets
  (receptionist / salon / mechanic / dealership) seed the generic engine — they
  are not separate products.
- **Included features:** business-onboarding (wizard), booking-system (config UI),
  telephony (number purchase UI), ai-voice-agent (persona UI)
- **Dependencies:** Parts 3–5
- **Acceptance criteria:** onboarding O6–O9; booking-system B9; telephony P9.
- **Verification:**
  - [x] Playwright: sign up → wizard → number → test call token issued → go live.
  - [x] Playwright: go live without a number; take offline closes the public link.
  - [x] Responsive check of Numbers at 375 / 768 / 1024 / 1440.
  - [x] Audit log entries for number assign, forwarding, and release.
  - [ ] Audit log assertions for go live and take offline (writes exist; tests
    do not assert those rows).
  - [ ] Booking-system B9 custom fields.
  - [ ] O9 usability study.
  - [ ] Live Retell audio on the test-call step.
- **Risks:** onboarding UX quality drives the 15-minute success metric; usability
  test with 2–3 real business owners. Real number purchase stays gated.

### Part 7 — Dashboard operations, follow-ups & notifications  `[ ]`  · M
- **Outcome:** staff can work the phone line daily: call list/filter/detail with
  transcript and actions, booking management (reschedule/cancel/block time),
  follow-up queue, email notifications, post-call summaries, and structured
  post-call fields (outcome, caller name, follow-up action) extracted or
  staff-editable. **Milestone M2.**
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

## Later horizon — after M3 (not authorized)

Do **not** start these with Parts 1–10. They exist so outbound/SMS does not leak
into v1. Full specs when the owner authorizes a later plan pass.
Evidence and UX: `COMPETITIVE_RESEARCH.md`. SMS carrier: **Texta**. Scale named
by the owner: ~100k numbers, 20–30 businesses.

### L1 — Contacts, DNC & structured call outcomes  `[ ]`
Contact directory, stages, DNC list, custom fields, CSV import. TCPA/DNC
compliance review before any outbound. Call PCA-style fields may already exist
from Part 7; this part attaches them to contacts.

### L2 — Outbound campaigns & automations  `[ ]`
Campaign wizard (agent + from-number + contact list + retries + concurrency).
Event rules (disposition/tag/call-completed → tag, campaign enroll, follow-up
call). Live transfer (deferred from v1). Optional visual flow builder is **not**
required; Ello can stay prompt + tools unless a later decision says otherwise.

### L3 — SMS via Texta  `[ ]`
Booking confirmations/reminders and in-call SMS using Texta’s existing number
inventory, not a new A2P stack from scratch. A2P 10DLC / Texta account
constraints still apply. Do not build Wozena’s SMS node independently of Texta.

---

## Cross-cutting verification *(applies to every part)*
- [ ] Lint, typecheck, tests and build pass in CI
- [ ] New server inputs validated with zod; tenant context required for data access
- [ ] Relevant `SECURITY_CHECKLIST.md` sections reviewed
- [ ] `PROJECT_STATUS.md` updated; ADR added for any new consequential decision
- [ ] No secrets, transcripts or PII in logs

## Open questions & plan-level risks *(optional)*
- [x] ADR-0002 own voice gateway — accepted 2026-12-09.
- [x] ADR-0003 Telnyx first — accepted 2026-12-09; owner still needs to create
  and fund the account before M1 live calls.
- [x] ADR-0005 Better Auth — accepted 2026-12-09.
- [ ] PRD open items (Spanish, recording, SMS timing, pilot systems, old routes, demo
  data) — defaults in PRD apply unless changed; none block Part 1.
- Risk: real-phone experience is worse than the browser demo — mitigation: Part 5
  spike, with the ADR-0002 fallback.
- Risk: scope creep before M1 — mitigation: no new features until a real call works.
- Risk: copying Wozena’s outbound/CRM into v1 — mitigation: later horizon is
  listed and unauthorized; Parts 1–10 stay inbound receptionist.

## Related documents
`PRD.md` · `ARCHITECTURE.md` · `COMPETITIVE_RESEARCH.md` · `.aies/features/` ·
`.aies/decisions/` · `PROJECT_STATUS.md` · `TESTING_PLAN.md` ·
`SECURITY_CHECKLIST.md`
