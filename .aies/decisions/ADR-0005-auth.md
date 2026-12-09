# ADR-0005: Better Auth with organizations

- **Status:** accepted (owner, 2026-12-09)
- **Date:** 2026-12-09

## Context
We need sign-up/login, email verification, password reset, social login, team
invites, multiple businesses per user, and roles. All of it in our own Postgres for
tenant joins, at low cost. The Next.js docs recommend using an auth library rather
than hand-rolling.

## Decision
Use Better Auth (open source, self-hosted) with its Prisma adapter and organization
plugin. A Better Auth organization maps 1:1 to a `Business`. Sessions live in the
database and are read in server components/actions through a server-only helper.

## Alternatives considered
- **Clerk** — excellent hosted UX and organizations. Rejected as default: per-user
  pricing at scale, user data outside our DB, and a vendor dependency in the hot path.
  Good choice if the owner prefers zero auth maintenance.
- **Auth.js** — mature, but organizations/roles/invites would be hand-built.
- **Custom (jose/iron-session)** — rejected: more security-sensitive code to own.

## Consequences
- **Positive:** data in our DB, no per-user fees, orgs + invites built in.
- **Negative / tradeoffs:** we own upgrades and email delivery; must follow the
  Next 16 Cache Components rules for reading sessions.
- **Follow-ups:** confirm current Better Auth compatibility with Next 16 and Prisma 7
  at the start of Part 3.
