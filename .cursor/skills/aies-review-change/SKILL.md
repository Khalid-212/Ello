---
name: aies-review-change
description: Review actual code changes (a diff, PR, or recent edits) for correctness, security, regressions, maintainability, performance, and missing tests. Use before merging or delivering non-trivial changes. Reports findings; does not auto-fix unless asked.
---

# AIES: Review Change

Review the *real* diff and return actionable, prioritized findings.

**When to use:** before delivering/merging a non-trivial change, or when asked to review.
**When NOT to use:** pre-release gating across the whole project (`aies-release-check`).

## Steps
1. **Pin the change set.** Determine exactly what changed (git diff / branch /
   uncommitted) and read it with surrounding context. If it cannot be determined, ask.
2. **Correctness** — logic, edge cases, and error handling against the intended behavior
   and acceptance criteria.
3. **Security** — run the `SECURITY_CHECKLIST` categories; for depth delegate to the
   `security-review` skill or the `security-review`/`bugbot` subagents. Watch authz,
   input validation, secrets, and injection.
4. **Regressions** — what existing behavior could break, and whether tests cover it.
5. **Maintainability** — clarity, scope creep, unnecessary abstraction, convention fit.
6. **Performance** — obvious hot paths, N+1 queries, unbounded work.
7. **Missing tests** — list untested critical paths.
8. **Produce findings** — each with a severity (blocker / high / medium / low), a
   `file:line` reference, and a concrete suggested fix.

## Ask / stop conditions
- Report findings; do not apply fixes unless the user asks (then scope them).
- Ask if the diff/scope cannot be identified.

## Expected outputs
- A prioritized findings report with severities and file references; a clear
  blocker/no-blocker verdict.

## Related skills
`security-review`, `testing-strategy`; `security-review` and `bugbot` subagents.
