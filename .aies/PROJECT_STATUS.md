# Project Status — Ello

**Last updated:** 2026-12-09

## Next action *(required)*
- Owner reviews Part 1, then authorizes **Part 2 — Multi-tenant data model & generic
  booking engine** (destructive dev-DB reset will need a separate explicit approval).

## Current work *(required)*
- Part 1 complete. Waiting for authorization of Part 2.

## Completed *(required)*
- Repository onboarding (`REPOSITORY_OVERVIEW.md`, 2026-12-07).
- PRD v0.2 with launch decisions (2026-12-07).
- Architecture, ADRs 0001–0008, detailed feature specs, implementation plan
  (2026-12-09).
- Part 1 — Foundation: npm workspaces (`apps/web`, `apps/voice` stub,
  `packages/{config,db,core}`), Node 22 pin, zod env, Vitest characterisation tests,
  Docker Compose Postgres, GitHub Actions CI, build no longer migrates/seeds.

## Remaining *(required)*
| Part | Status | Notes |
|------|--------|-------|
| 1 — Foundation: monorepo, quality gates | `[x]` | Local lint/typecheck/test/build passed; CI workflow not yet run on GitHub |
| 2 — Multi-tenant model & booking engine | `[ ]` | Dev DB reset needs explicit approval |
| 3 — Auth, teams, tenant dashboard | `[ ]` | Better Auth (ADR-0005 accepted) |
| 4 — Voice gateway & config-driven agent | `[ ]` | Own gateway (ADR-0002 accepted) |
| 5 — Telephony: real US numbers (M1) | `[ ]` | Telnyx (ADR-0003 accepted); owner creates account; starts with spike |
| 6 — Self-serve onboarding & settings | `[ ]` | |
| 7 — Dashboard ops & notifications (M2) | `[ ]` | |
| 8 — Integrations framework | `[ ]` | Pilot systems unknown |
| 9 — Second AI provider & evaluation | `[ ]` | Can run parallel after Part 5 |
| 10 — Launch hardening & production (M3) | `[ ]` | Prod deploy/migrations need approval |
| S1 — Phone-app bridge spike | `[ ]` | Optional, not recommended now |

## Known bugs *(if applicable)*
- Demo: unauthenticated `/api/tools/execute` can create bookings — severity: high if
  exposed · fixed by Part 4 (open until then; do not deploy the demo publicly).
- Demo: slot maths uses server-local time, not business timezone — severity: med ·
  fixed by Part 2.
- Demo: every booking creates a new customer — severity: low · fixed by Part 2.

## Open decisions *(if applicable)*
- Resolved 2026-12-09: own voice gateway (ADR-0002), Telnyx (ADR-0003), Better Auth
  (ADR-0005).
- PRD open questions (Spanish, recording, SMS timing, pilot systems, old routes,
  demo data) — defaults apply.

## Blocked / awaiting approval *(if applicable)*
- Part 2 — needs: owner authorization. Resetting the dev database needs a further
  explicit approval when that part starts.

## Related documents
`IMPLEMENTATION_PLAN.md` · `PRD.md` · `ARCHITECTURE.md` · `.aies/decisions/`
