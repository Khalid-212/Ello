---
name: aies-plan-project
description: Turn a PRD into a practical product and technical blueprint and a feature-based implementation plan with parts sized to complexity. Use after aies-new-project and before implementation. Does not write feature code.
---

# AIES: Plan Project

Produce the architecture and a sequenced, feature-based plan. Plan — do not build.

**When to use:** a PRD exists and the project is ready to be planned.
**When NOT to use:** requirements still unclear (`aies-new-project`); ready to build an
approved part (`aies-execute-part`).

## Steps
1. **Read `.aies/PRD.md`.** Confirm the chosen stack: for new code decide it and record
   the rationale as an ADR; adapt to any existing code via `stack-detection`.
2. **Blueprint the architecture** in `.aies/ARCHITECTURE.md` (structure, data model,
   cross-cutting concerns). Use `architecture-review` for structural judgment.
3. **Detail features.** Fill `.aies/features/<slug>.md` for core features with testable
   acceptance criteria.
4. **Divide into parts** in `.aies/IMPLEMENTATION_PLAN.md`. Each part has an outcome,
   its features, dependencies, acceptance criteria, verification steps, risk, and status.
   Combine small related features; split large or complex ones. Scale the number and
   size of parts to the project's real complexity — keep small projects light.
5. **Order by dependency** and mark the first part as the proposed authorized part.
6. **Record consequential decisions** as ADRs in `.aies/decisions/`; initialize
   `.aies/PROJECT_STATUS.md`.
7. **Present the plan** and get approval of both the plan and which part to start.

## Ask / stop conditions
- Ask before committing to consequential architecture tradeoffs (e.g. database, auth
  model) when they are hard to reverse.
- Do **not** implement. Stop after the plan is approved; hand off to `aies-execute-part`.

## Expected outputs
- `.aies/ARCHITECTURE.md`, `.aies/IMPLEMENTATION_PLAN.md`, detailed feature specs,
  relevant ADRs, initialized `.aies/PROJECT_STATUS.md`.

## Related skills
`aies-new-project` (precedes), `stack-detection`, `architecture-review`,
`aies-execute-part` (next).
