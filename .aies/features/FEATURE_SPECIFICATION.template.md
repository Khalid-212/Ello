# Feature — `<feature name>`

> **What this is:** the detailed spec for one feature listed in `PRD.md`. Copy per
> feature to `.aies/features/<slug>.md`. This is where acceptance criteria are defined
> in full; `IMPLEMENTATION_PLAN.md` references them rather than duplicating.
> **Section tags:** *(required)* · *(optional)* · *(if applicable)*.

## Expected behavior *(required)*
<!-- What the feature does, plainly. The "done" picture. -->

## User flows *(required)*
<!-- Main step-by-step flows, including the primary happy path. -->
- `<flow>`: `<step → step → step>`

## Acceptance criteria *(required)*
<!-- Observable and testable. These gate "done" for this feature. -->
- [ ] `<criterion>`
- [ ] `<criterion>`

## Permissions *(if applicable)*
<!-- Who can do what; role/ownership checks that must be enforced. -->
- `<role>` can `<action>`

## Validation *(if applicable)*
<!-- Input rules enforced server-side: required fields, formats, limits. -->
- `<field>`: `<rule>`

## Error states *(if applicable)*
<!-- How failures behave and what the user sees. -->
- `<condition>` → `<handling / message>`

## Responsive behavior *(if applicable)*
<!-- Layout/interaction expectations across mobile, tablet, laptop, desktop. -->

## Scope *(optional)*
- **In scope:** `<...>`  ·  **Out of scope:** `<...>`

## Data & API *(optional)*
- **Entities / fields:** `<...>`  ·  **Endpoints:** `<method + path + purpose>`

## Dependencies, assumptions & open questions *(optional)*
- Depends on: `<other features/services/parts>`
- Assumption: `<...>`
- [ ] Open question: `<...>`

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
