# Project Status — Ello

**Last updated:** 2026-12-25

## Decisions 2026-12-11
- Scope change: outbound AI calling campaigns (Texta subscribers, offers) pulled
  forward as the next major work. PRD v0.4.
- Voice engine: **Retell** (ADR-0009, supersedes ADR-0002 for production).
  Numbers stay on Telnyx via SIP.
- Texta integration starts with CSV import/export.
- Plan v0.4: new Part R (Retell) and Part C (contacts, consent, campaigns) before
  Part 6. Needs: Retell account + API key, funded Telnyx, and a TCPA legal
  review before any live campaign.
- UI: landing updated for answering + campaigns (campaigns marked "Coming soon");
  whole app moved to the landing's dark theme; design system recorded in
  `.aies/DESIGN_GUIDE.md` and enforced by `.cursor/rules/50-design-guide.mdc`.
- **Part R authorized and integrated** (web calls working). Numbers via Retell.
  Retell is English only; Amharic tests stay on the gateway. Texta is a separate
  product: contacts arrive by CSV (phone required, name optional).
- **Part C authorized (2026-12-14)** — foundations in progress; live dials gated.

## Next action *(required)*
- Rest of Part 6 is built: number setup, test call checklist, go live, and
  Finish setup until LIVE. Do not start Part 7 until that part is authorized.
- Real number purchase stays off unless `NUMBER_PURCHASE_LIVE=1` is set after
  explicit approval.
- Part C software is in place. Live dials stay off. Enable
  `OUTBOUND_DIALS_ENABLED=1` only after a TCPA review and an explicit approval
  to place real calls.
- Local demo/auth uses Docker Postgres `127.0.0.1:5439`. Run `npm run dev`.
  Apply pending Prisma migrations on that database only.

## Current work *(required)*
- Call opening `[x]`: default pickup is “Hello, you've reached {business}…” with
  no name and no AI mention. If a caller asks for a name, the agent says it is
  not allowed to say its name. Settings → Agent can edit the greeting and
  general guide, and turn AI disclosure on or off.
- Signed-in entry `[x]`: a signed-in visit to `/` shows Open desk. `/sign-in`
  and `/sign-up` redirect to the desk. Spec: `.aies/features/signed-in-entry.md`.
- AI writing help `[x]`: Draft with AI / Fix with AI on offering description,
  About, campaign offer, and campaign script. Spec:
  `.aies/features/ai-writing-assist.md`.
- Cafe menu `[x]`: Settings toggle, Menu section from information-only items,
  `list_services` unchanged. Spec: `.aies/features/cafe-menu.md`.
- Share public Line `[x]`: Line page Copy link for LIVE businesses. DRAFT and
  SUSPENDED show that the public link is not ready. Spec:
  `.aies/features/share-public-line.md`.
- Go live `[x]`: Numbers page can search and assign a fake local number, save
  forwarding, release with confirmation, go live, and take offline. LIVE does
  not require a phone number. Finish setup stays until LIVE. Spec:
  `.aies/features/go-live.md`. Live Retell audio and a real carrier purchase
  were not run.
- Part 6b `[x]`: LIVE businesses have a signed-out `/call/[slug]` Line. Public
  starts are rate-limited. `/receptionist` stays signed-in for DRAFT tests.
  Live Retell audio on the public page was not placed.
- Part 6a `[x]`: setup wizard, catalog offerings, setup reminder, and Settings
  editors are in place. Live Retell pickup of catalog edits (S13) was not
  called. State remains optional on the business location.
- Part C `[~]`: wizard, compliance gate, fake outbound, voicemail retries,
  `opt_out`, and outcome export are built. Live Retell dials remain gated.
- Vercel production builds now apply pending Prisma migrations before `next build`.
  Preview, local, and CI builds still skip migrate.

## Completed *(required)*
- Repository onboarding (`REPOSITORY_OVERVIEW.md`, 2026-12-07).
- PRD v0.2 with launch decisions (2026-12-07); v0.3 competitive update (2026-12-09).
- Architecture, ADRs 0001–0008, detailed feature specs, implementation plan
  (2026-12-09).
- Part 1 — Foundation: npm workspaces (`apps/web`, `apps/voice`,
  `packages/{config,db,core}`), Node 22 pin, zod env, Vitest characterisation tests,
  Docker Compose Postgres, GitHub Actions CI, build no longer migrates/seeds.
- Wozena trial tour + Ello plan update (inbound v1 unchanged; outbound/Texta later).
- Part 2 — Multi-tenant schema, `TenantContext` repositories, timezone-aware booking
  engine, US seed (Riverside Auto Care, Austin, America/Chicago), demo tools/prompt
  rewired. B1–B8 and O5 (data layer) covered by tests.
- Part 3 — Better Auth (email/password, verify, reset, optional Google), organizations
  1:1 with businesses, invites (admin/staff, 7 days), last-owner protection,
  tenant-scoped dashboard (D1), demo write APIs closed. O1–O5 and D1 covered by
  Vitest + Playwright.
- Part 4 — Own voice gateway (`apps/voice` WebSocket), `packages/voice-providers`
  (Gemini Live + fake adapter), config-driven prompt/tools, in-process tools T1–T7,
  browser test call for members, `/api/live/token` and `/api/tools/execute` removed.
  V1–V6 (V3 browser only). Fake-provider scripted call tests.
- Part 5 — `packages/telephony` (Telnyx + fake adapters, Ed25519 webhooks, μ-law
  codec), inbound routing to LIVE businesses, 60s single-use PHONE tokens,
  gateway `/telephony` + SIGTERM drain, `TELEPHONY_SECONDS` usage. Seeded Riverside
  line `+15125550142` (provider `fake`). P2, P3, P5, P6, P8 and V3 codec covered
  by tests. P9 deferred to Part 6.
- Part 6a — Business catalog, setup wizard, and settings (2026-12-20).
  `/onboarding` is the wizard; Settings edits location, hours, offerings, and
  booking; the Finish setup reminder sits above Notifications. Catalog migration
  `20261219120000_business_catalog_setup` is on Docker 5439.
- Part 6b — Public Line (2026-12-20). `/call/[slug]` is open for LIVE
  businesses; public starts write real bookings and messages; `/receptionist`
  stays signed-in.
- Signed-in entry (2026-12-22). Landing CTAs switch to Open desk; signed-in
  `/sign-in` and `/sign-up` no longer show those forms.
- AI writing help (2026-12-22). Owners can draft or fix offering descriptions,
  About, campaign offers, and campaign scripts. Staff cannot. Tests use a fake
  writer.
- Cafe menu (2026-12-22). Owners and admins can turn on a Settings menu.
  Information-only items then appear under Menu. Staff can view. Migration
  `20261222100000_business_menu_enabled` is on Docker 5439.
- Share public Line (2026-12-22). Signed-in Line can copy `/call/[slug]` when
  the business is LIVE. DRAFT businesses see that the public link is not ready.
- Go live (2026-12-25). Owners can assign a fake local number, place a browser
  test call, and set the business LIVE. The public web Line can open without a
  number. Settings → Agent edits the greeting and guide.

## Remaining *(required)*
| Part | Status | Notes |
|------|--------|-------|
| 1 — Foundation: monorepo, quality gates | `[x]` | Local lint/typecheck/test/build passed; CI workflow not yet run on GitHub |
| 2 — Multi-tenant model & booking engine | `[x]` | Docker 5439 migrated; localhost:5432/ello left on the old schema |
| 3 — Auth, teams, tenant dashboard | `[x]` | Better Auth 1.4.9; auth migration on Docker 5439 only |
| 4 — Voice gateway & config-driven agent | `[x]` | Own gateway (ADR-0002); browser test calls |
| 5 — Telephony: real US numbers (M1) | `[x]` | Software path done; live PSTN / Telnyx account / staging `[!]` |
| 6a — Catalog, wizard & settings | `[x]` | Wizard, reminder, Settings, catalog tools; S13 live Retell call not run |
| 6b — Public Line | `[x]` | LIVE `/call/[slug]` without login; signed-in Line stays |
| 6 — Self-serve onboarding & settings | `[~]` | Number UI, test call, go live built with fake numbers; B9, presets, O9, real purchase remain |
| 7 — Dashboard ops & notifications (M2) | `[ ]` | D2–D8 |
| 8 — Integrations framework | `[ ]` | Pilot systems unknown |
| 9 — Second AI provider & evaluation | `[ ]` | Can run parallel after Part 5 |
| 10 — Launch hardening & production (M3) | `[ ]` | Prod deploy/migrations need approval |
| S1 — Phone-app bridge spike | `[ ]` | Optional, not recommended now |
| L1–L3 — Outbound, DNC, Texta SMS | `[ ]` | After M3 only; not authorized |

## Known bugs *(if applicable)*
- localhost:5432/ello still has the old Dealership schema. Do not migrate/reset it
  without explicit approval. Local demo uses Docker `5439`.
- `GET /api/test/mailbox`, `POST /api/test/public-line`, and
  `POST /api/test/business-status` exist when `AUTH_MAILBOX=1` (local/e2e
  only). Do not set that flag in production.
- Public call start rate limit is in-memory per process, keyed by the first
  `x-forwarded-for` hop.
- Writing-assist rate limit is in-memory per process, keyed by signed-in user
  id (20 calls / 10 minutes).
- Manual Gemini Live browser latency was not measured in Part 4 verification.
- Operator alert for unassigned/draft/suspended inbound is `console.error` with
  redacted E.164, not a pager.

## Open decisions *(if applicable)*
- Resolved 2026-12-09: own voice gateway (ADR-0002), Telnyx (ADR-0003), Better Auth
  (ADR-0005).
- PRD open questions (Spanish, recording, SMS timing, pilot systems, old routes,
  demo data) — defaults apply.
- Outbound/Texta timing remains post-v1 unless the owner explicitly pulls it
  forward.

## Blocked / awaiting approval *(if applicable)*
- Part 7 — needs: owner authorization.
- Telnyx account, buying a real US number, and staging deploy of web + voice —
  needs: explicit approval (cost + production-adjacent). Do not set
  `NUMBER_PURCHASE_LIVE=1` without that approval.
- Migrating or resetting `localhost:5432/ello` — needs: explicit approval.

## Related documents
`IMPLEMENTATION_PLAN.md` · `PRD.md` · `ARCHITECTURE.md` · `COMPETITIVE_RESEARCH.md` ·
`.aies/decisions/`
