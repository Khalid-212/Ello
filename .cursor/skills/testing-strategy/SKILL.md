---
name: testing-strategy
description: Select and implement appropriate unit, integration, and end-to-end tests for the work at hand, matching the project's existing test tooling. Use when adding or changing behavior.
---

# Testing Strategy

Choose and implement the right tests for the change, using the project's existing tooling.

## Steps
1. Detect the test tooling (via `stack-detection`) and follow the existing test patterns.
2. Prioritize by risk: cover critical logic, edge cases, and error paths first.
3. Pick the levels that fit:
   - **Unit** — pure logic, validation, error handling.
   - **Integration** — module / DB / API boundaries.
   - **End-to-end** — critical user flows (when an app and E2E tooling exist).
4. For UI, include empty / loading / error states; see `responsive-verification` for layout.
5. For brownfield, add regression tests for behavior the change could affect.
6. Run the tests and capture the real results (commands + outcomes).

## Expected output
Implemented tests appropriate to the change, plus the actual run results.

## Ask / stop
- If no test tooling exists and the change is non-trivial, propose adding one before
  asserting coverage, rather than claiming the change is tested.

## Related skills
`verification`, `stack-detection`, `aies-execute-part`.
