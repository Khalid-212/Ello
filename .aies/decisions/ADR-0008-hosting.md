# ADR-0008: Vercel (web) + Fly.io (voice) + Neon (Postgres), US region

- **Status:** proposed
- **Date:** 2026-12-09

## Context
The web app is Next.js 16. The voice gateway needs long-lived WebSockets, graceful
draining and low latency to US callers and AI providers. The database setup already
supports pooled + direct URLs. Costs must stay low during pilots.

## Decision
Deploy `apps/web` to Vercel, `apps/voice` to Fly.io in a US region (with an
always-on minimum of one machine), and use Neon Postgres in a US region. Staging
mirrors production.

## Alternatives considered
- Everything on Fly.io / Railway / Render — fewer vendors; viable if Vercel cost or
  limits become a problem (Next.js self-hosting is documented).
- AWS (ECS + RDS) — more control, more ops than a small team needs now.

## Consequences
- **Positive:** managed, cheap at low volume, a good fit for each workload.
- **Negative / tradeoffs:** three vendors and their secrets; cross-vendor latency
  (keep all in the same US region).
- **Follow-ups:** production deploys need explicit approval; set up in Part 10, with
  staging from Part 5.
