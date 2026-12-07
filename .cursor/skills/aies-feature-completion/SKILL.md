---
name: aies-feature-completion
description: Repeatable end-to-end workflow to take a single feature from understanding to reported completion, with checks scaled to the feature's risk and complexity. Use when implementing a discrete feature in any project. Orchestrates other skills rather than duplicating them.
---

# AIES: Feature Completion

A consistent path every feature passes through. This skill **orchestrates**; it defers
the detailed method to the referenced skills.

**When to use:** implementing one discrete feature (greenfield or brownfield).
**When NOT to use:** whole-project setup (`aies-new-project`/`aies-plan-project`) or
release gating (`aies-release-check`). For a part already in the implementation plan, use
`aies-execute-part` directly.

## Stages
1. **Requirement understanding** — confirm the feature's acceptance criteria and clarify
   material unknowns (greenfield context from `aies-new-project`; brownfield via
   `aies-scope-change`).
2. **Codebase investigation** — inspect the relevant code and conventions (brownfield:
   `aies-onboard-repository` / `aies-scope-change`).
3. **Implementation approach** — choose the minimal approach; flag high-risk actions for
   approval.
4. **Implementation** — build within scope (for a planned part use `aies-execute-part`);
   apply `ui-design` for UI.
5. **Relevant testing** — `testing-strategy`; run tests; for UI, verify empty/loading/error
   states and run `responsive-verification`.
6. **Code review** — `aies-review-change` for non-trivial features.
7. **Documentation & reporting** — update the feature spec and `.aies/PROJECT_STATUS.md`;
   report using the quality-reporting format.

## Scale checks to risk & complexity
- **Low / trivial:** lightweight — still test and verify, but skip formal scoping/review.
- **Medium:** inspect, explain decisions, add tests, self-review.
- **High / complex:** full investigation, scoping, review, and `aies-release-check`, with
  explicit approvals for high-risk steps.

## Ask / stop conditions
- Stop and request approval before high-risk operations.
- Do not claim completion without verification appropriate to the risk level.
- Do not automatically start another feature or part.

## Expected outputs
- A completed, verified feature with tests, updated documentation and status, and a
  completion report.

## Related skills
`aies-scope-change`, `aies-execute-part`, `aies-review-change`, `ui-design`,
`testing-strategy`, `responsive-verification`, `verification`.
