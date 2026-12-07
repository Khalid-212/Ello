---
name: aies-execute-part
description: Implement exactly one authorized part from the implementation plan — inspect, implement, test, self-review, update status, and stop. Use when the user authorizes a specific part to build. Never auto-continues to the next part.
---

# AIES: Execute Part

Deliver one authorized part to a verified, reported state — then stop.

**When to use:** a plan exists and the user has authorized a specific part.
**When NOT to use:** no plan yet (`aies-plan-project`); reviewing a finished change
(`aies-review-change`).

## Steps
1. **Confirm scope.** Identify the single authorized part. If ambiguous, ask. Work on
   exactly one part.
2. **Re-read** the part and its feature specs, including acceptance criteria.
3. **Inspect** the relevant existing code and conventions before writing anything.
4. **Plan the approach.** Flag any high-risk action and get explicit approval before it
   (per the risk-and-approval rule).
5. **Implement** strictly within the part's scope — follow existing conventions, add no
   unrelated refactors, apply the `ui-design` skill for UI work.
6. **Test** per `testing-strategy`; run build, type check, and the relevant tests, and
   capture real results.
7. **Verify** at runtime; for UI, confirm empty, loading, and error states are handled and
   run `responsive-verification` proportional to the change.
8. **Self-review** against acceptance criteria; for non-trivial parts run
   `aies-review-change`.
9. **Update** `.aies/IMPLEMENTATION_PLAN.md` and `.aies/PROJECT_STATUS.md` status.
10. **Report** using the quality-reporting format, then **stop**.

## Ask / stop conditions
- Stop and request approval before any high-risk operation.
- If acceptance criteria cannot be met, report honestly instead of claiming completion.
- **Do not automatically start the next part.** End the turn after reporting.

## Expected outputs
- Scoped code changes and tests; updated plan and status; a completion report.

## Related skills
`aies-plan-project` (precedes), `ui-design`, `testing-strategy`,
`responsive-verification`, `aies-review-change`.
