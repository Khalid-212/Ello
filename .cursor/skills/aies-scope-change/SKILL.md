---
name: aies-scope-change
description: Scope a requested change in an existing application — identify affected modules, dependencies, risks, and the tests required, before implementing. Use for any non-trivial brownfield change. Plans scope; does not implement.
---

# AIES: Scope Change

Understand the blast radius and risks of a change before writing it.

**When to use:** a change is requested in an existing app and it is not trivial.
**When NOT to use:** the repo is unfamiliar (run `aies-onboard-repository` first);
executing an already-scoped change (`aies-execute-part`).

## Steps
1. **Ensure context.** If the repository is not yet understood, run
   `aies-onboard-repository` first.
2. **Clarify** the intended behavior and its acceptance criteria.
3. **Trace impact.** Find the affected files, modules, and call sites; map dependencies
   and the blast radius (what else relies on the code being changed).
4. **Assess risk.** Identify data, auth, shared-code, and migration risks and classify
   the change by the risk-and-approval rule.
5. **Decide tests.** List the new tests and the regression tests needed
   (via `testing-strategy`).
6. **Propose a minimal approach** and state explicitly what will *not* change — no broad
   refactor beyond the task.
7. **Record scope** in a `.aies/features/<slug>.md` and/or an
   `.aies/IMPLEMENTATION_PLAN.md` part; update `.aies/PROJECT_STATUS.md`.
8. **Present scope and risks**; get approval for any high-risk items.

## Ask / stop conditions
- Stop and request approval before high-risk operations.
- Do not implement consequential changes until scope is clear/approved; then hand off to
  `aies-execute-part`.

## Expected outputs
- A written change scope (feature spec and/or plan part) with impacted areas, risk
  level, and the required test list.

## Related skills
`aies-onboard-repository`, `testing-strategy`, `aies-execute-part`, `aies-review-change`.
