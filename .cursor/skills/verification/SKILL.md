---
name: verification
description: Verify completed work with real evidence (build, tests, runtime, browser) before declaring it done, instead of merely claiming completion. Use at the end of any task.
---

# Verification

Enforce "verify, don't claim": confirm work with real evidence before declaring it done.

## Evidence ladder (use what fits the change)
1. **Static** — build, type check, and lint pass.
2. **Tests** — relevant unit/integration/e2e run and pass (capture commands + output).
3. **Runtime** — the feature actually runs and does what the acceptance criteria require.
4. **UI** — empty / loading / error states handled; `responsive-verification` done for
   major UI.

## Steps
1. Re-read the acceptance criteria for the work.
2. Gather evidence up the ladder, proportional to risk and complexity.
3. If any criterion is unmet or unverified, say so explicitly — do not claim completion.

## Expected output
A concise evidence summary mapped to the acceptance criteria, suitable for the completion
report (rule `40-quality-reporting`).

## Related skills
`testing-strategy`, `responsive-verification`, `aies-execute-part`, `aies-release-check`.
