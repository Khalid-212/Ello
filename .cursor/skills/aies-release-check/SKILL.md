---
name: aies-release-check
description: Pre-release verification — run and inspect tests, build, lint, type checks, dependency and security audits, and assess deployment readiness. Use before a release or deploy. Never deploys; deployment requires explicit approval.
---

# AIES: Release Check

Produce an evidence-based go/no-go. Verify — never deploy.

**When to use:** before cutting a release or deploying.
**When NOT to use:** reviewing a single diff (`aies-review-change`).

## Steps
1. **Discover checks** from the project's scripts: build, test, lint, type check, audit.
2. **Run them** (these are low-risk) and capture the real output. Never report a pass
   without evidence.
3. **Dependencies** — audit for known vulnerabilities; flag outdated or risky packages.
4. **Security** — a focused pass of `SECURITY_CHECKLIST` over the release scope.
5. **Acceptance** — confirm shipped features meet their criteria (via `verification`).
6. **Deployment readiness** — required env/config/secrets present; migrations reviewed
   (migrations are high-risk → approval); a rollback path exists.
7. **Report** readiness: pass/fail per check, blockers, residual risks, and a go/no-go
   recommendation.

## Ask / stop conditions
- **Never deploy or run production/destructive operations without explicit, specific
  approval** (risk-and-approval rule). Deployment is a separate, approved action.
- Stop at the readiness report.

## Expected outputs
- A release-readiness report: each check with real results, blockers, risks, and a
  go/no-go recommendation.

## Related skills
`verification`, `security-review`, `testing-strategy`, `aies-review-change`.
