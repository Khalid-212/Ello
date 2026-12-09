# ADR-0006: Shared-schema multi-tenancy enforced in the data layer

- **Status:** accepted
- **Date:** 2026-12-09

## Context
Every business's data must be isolated (PRD NFR). Expected scale for v1 is tens to
hundreds of small businesses.

## Decision
Use one database and one schema, with a `businessId` column on every tenant table.
All reads and writes go through `packages/core` repository functions that require a
`TenantContext` and scope every query. The context comes from the session (web) or
the verified call token (voice). Tests assert cross-tenant access fails. Postgres
row-level security can be added later as defence in depth.

## Alternatives considered
- Schema- or database-per-tenant — rejected: migration and connection overhead
  without benefit at this scale.
- RLS from day one — deferred: extra complexity with Prisma's pooled connections;
  revisit before enterprise customers.

## Consequences
- **Positive:** simple ops, simple migrations, cheap.
- **Negative / tradeoffs:** isolation depends on code discipline — mitigated by a
  single data layer, lint rule and tests.
