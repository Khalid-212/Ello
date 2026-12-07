# Testing Plan — `<project / feature name>`

> **What this is:** an actionable plan for *what* to test, *how*, and the *current
> state*. Prioritize by risk — cover critical and fragile paths first, not everything
> equally. Match the project's existing test tooling.
> **Section tags:** *(required)* · *(if applicable)*. Lives at `.aies/TESTING_PLAN.md`.

## Tooling *(required)*
<!-- Detected from the project; see REPOSITORY_OVERVIEW.md. -->
- **Unit/integration:** `<e.g. Vitest/Jest>`  ·  **E2E:** `<e.g. Playwright/Cypress>`
- **Run commands:** `<e.g. npm test · npm run test:e2e>`

## Risk-based priorities *(required)*
<!-- The few areas where a bug would hurt most. -->
- `<critical path / high-risk area>`

## Unit tests *(required)*
- [ ] `<pure logic, edge cases, error paths for: ...>`

## Integration tests *(if applicable)*
- [ ] `<module / DB / API boundaries for: ...>`

## End-to-end tests *(if applicable)*
- [ ] `<critical user flow: ...>`

## Accessibility tests *(if applicable)*
<!-- For UI: keyboard navigation, focus order, labels/roles, contrast. -->
- [ ] `<key screens checked for: ...>`

## Security tests *(if applicable)*
<!-- Authz checks, input abuse, and the items flagged in SECURITY_CHECKLIST.md. -->
- [ ] `<e.g. unauthorized access rejected for: ...>`

## Visual / responsive tests *(if applicable)*
<!-- For UI; proportional to the change. Use browser tools when available. -->
- [ ] Key flows verified at mobile / tablet / laptop / desktop widths
- [ ] Empty, loading, and error states render correctly

## Regression *(if applicable)*
<!-- Brownfield: existing behavior affected by this change still passes. -->
- [ ] `<existing behavior to re-verify>`

## Gaps & sign-off *(required)*
- **Not tested (and why):** `<explicitly untested areas>`
- **Results:** `<pass/fail summary + command output reference>`
- **Date:** `<YYYY-MM-DD>`

## Related documents
`FEATURE_SPECIFICATION.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md`
