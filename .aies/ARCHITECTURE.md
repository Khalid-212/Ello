# Architecture — `<project name>`

> **What this is:** the technical shape of the system — *how* we build what `PRD.md`
> describes. **Greenfield:** document the target architecture. **Brownfield:** document
> the current architecture first, then any target changes this work introduces.
> **Section tags:** *(required)* · *(optional)* · *(if applicable)*.
> Decisions with real tradeoffs get their own `DECISION_RECORD`.
> Lives at `.aies/ARCHITECTURE.md`.

## Stack *(required)*
<!-- Languages, frameworks, runtime, key libraries. Brownfield: mirror REPOSITORY_OVERVIEW. -->

## Modules & responsibilities *(required)*
<!-- The main modules/layers and what each one owns. A short bullet map is enough. -->
- `<module>` — `<responsibility>`

## Key trade-offs & decisions *(required)*
<!-- One line each; link the full rationale. -->
- `<decision / trade-off>` → `.aies/decisions/ADR-<NNNN>-<slug>.md`

## Data flows *(optional)*
<!-- How data moves through the system for the main operations; a small diagram helps. -->

## Database *(if applicable)*
<!-- Engine, core entities and relationships, where schema/migrations live. Reference the
     real schema; do not restate it in full. -->

## External integrations *(if applicable)*
<!-- Third-party services, APIs, queues, storage, and how they are accessed. -->

## Authentication & authorization *(if applicable)*
<!-- Identity provider/approach, session/token model, how authorization is enforced. -->

## Deployment *(if applicable)*
<!-- Environments, build/release flow, hosting, config/secrets, migrations, rollback. -->

## Cross-cutting concerns *(optional)*
- **Configuration & secrets:** `<approach>`
- **Error handling & logging:** `<approach>`
- **State / data flow:** `<approach>`

## Assumptions, risks & tech debt *(optional)*
- `<assumption / risk / debt>` — impact: `<...>` · mitigation: `<...>`

## Related documents
`PRD.md` · `REPOSITORY_OVERVIEW.md` · `IMPLEMENTATION_PLAN.md` · `.aies/decisions/`
