# ADR-0001: Monorepo with separate web and voice deployables

- **Status:** accepted (implemented in Part 1, 2026-12-09)
- **Date:** 2026-12-09

## Context
Live phone calls need a long-lived, bidirectional WebSocket per call. The Next.js 16
docs state that on hosts that run Route Handlers as functions, WebSockets do not work
and long-running handlers may be terminated. The web app (dashboard, onboarding,
webhooks) and the voice bridge also have different scaling and deploy needs:
redeploying must not drop live calls. Both must share the domain logic and database
schema.

## Decision
Convert the repo to an npm workspaces monorepo: `apps/web` (Next.js),
`apps/voice` (Node WebSocket gateway + worker), and shared `packages/` (`db`, `core`,
`voice-providers`, `telephony`, `config`). The existing `src/` moves to `apps/web`.

## Alternatives considered
- Single Next.js app with a custom server handling WebSocket upgrades — rejected:
  every web deploy restarts live calls, Vercel can't host it, and the docs note
  custom servers lose some optimizations.
- Separate repositories — rejected: duplicated schema/types and harder atomic changes.
- Turborepo/Nx — not needed yet; npm workspaces are enough. Revisit if CI gets slow.

## Consequences
- **Positive:** independent deploys and scaling; voice can drain calls; domain logic
  is framework-free and testable.
- **Negative / tradeoffs:** two deploy targets; workspace setup and path changes.
- **Follow-ups:** Part 1 performs the move; CI runs per-workspace checks.
