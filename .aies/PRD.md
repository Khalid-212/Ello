# Product Requirements — `<product / capability name>`

> **What this is:** the product source of truth — *what* we are building and *why*.
> Keep it product-focused; technical decisions belong in `ARCHITECTURE.md`.
> **Greenfield:** describe the whole product. **Brownfield:** describe the new
> capability/epic and how it fits the existing product.
> **Section tags:** *(required)* = fill for every project · *(optional)* = skip for
> small projects · *(if applicable)* = only when the project has that concern.
> Lives at `.aies/PRD.md`. Replace every `<placeholder>`; delete guidance comments.

## Purpose *(required)*
<!-- 2–4 sentences: what this product is and the value it delivers. -->

## Problems *(required)*
<!-- The concrete problems/pain points this solves. -->
- `<problem>`

## Target users *(required)*
<!-- Who uses it and their primary jobs/goals. -->
- `<user type>` — needs `<goal>`

## Requirements — core features *(required)*
<!-- The must-have functionality. Each maps to a FEATURE_SPECIFICATION. -->
- `<feature>` → see `.aies/features/<slug>.md`

## Non-goals *(required)*
<!-- Explicitly out of scope, to prevent scope creep. -->
- `<not doing, and why>`

## Open questions *(required)*
- [ ] `<question blocking or shaping scope>`

## User journeys *(optional)*
<!-- Key end-to-end flows, step by step, for the main scenarios. -->
- `<journey name>`: `<step → step → step>`

## Secondary features *(optional)*
- `<nice-to-have>`

## Constraints *(optional)*
<!-- Deadlines, budget, platform, compliance, systems to integrate with. -->

## Non-functional requirements *(optional)*
<!-- Performance, security posture, accessibility, responsiveness, availability. -->

## Success metrics *(optional)*
<!-- How we know it works: adoption, task success, performance targets. -->

## Assumptions & risks *(optional)*
- Assumption: `<...>`
- Risk: `<...>` — mitigation: `<...>`

## Related documents
`ARCHITECTURE.md` · `IMPLEMENTATION_PLAN.md` · `.aies/features/` · `PROJECT_STATUS.md`
