# Implementation Plan — `<project name>`

> **What this is:** the feature-based, incremental plan. Each part delivers meaningful
> working progress. Implement **only the currently authorized part**; do not build
> everything at once. Works for greenfield builds and brownfield changes alike.
> **Section tags:** *(required)* · *(optional)*. Detailed acceptance criteria live in
> each feature spec — reference them here rather than restating them.
> Lives at `.aies/IMPLEMENTATION_PLAN.md`.

## Approach *(required)*
<!-- 2–3 sentences on how the work is sequenced and why. -->

## Status legend
`[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked / awaiting approval

---

### Part 1 — `<name>`  `[ ]`  *(required per part)*
- **Outcome:** `<the working capability this part delivers>`
- **Included features:** `<feature>` (`.aies/features/<slug>.md`)
- **Dependencies:** `<other parts, or "none">`
- **Acceptance criteria:**
  - [ ] `<observable, testable condition>`
- **Verification:**
  - [ ] `<build / typecheck>`
  - [ ] `<tests to run>`
  - [ ] `<runtime / responsive / browser check if UI>`
- **Risks:** `<risk + any high-risk action needing approval>`

### Part 2 — `<name>`  `[ ]`
- **Outcome:** `<...>`
- **Included features:** `<...>`
- **Dependencies:** `<Part 1 / ...>`
- **Acceptance criteria:**
  - [ ] `<...>`
- **Verification:**
  - [ ] `<...>`
- **Risks:** `<...>`

<!-- Add parts as needed. Combine small related features; split large/complex ones. -->

---

## Cross-cutting verification *(optional)*
<!-- Applies to every part; keep if useful. -->
- [ ] Builds / typechecks clean
- [ ] Relevant tests pass (see `TESTING_PLAN.md`)
- [ ] Security items addressed (see `SECURITY_CHECKLIST.md`)

## Open questions & plan-level risks *(optional)*
- [ ] `<question affecting sequencing or scope>`
- Risk: `<cross-part risk>` — mitigation: `<...>`

## Related documents
`PRD.md` · `.aies/features/` · `PROJECT_STATUS.md` · `TESTING_PLAN.md` · `SECURITY_CHECKLIST.md`
