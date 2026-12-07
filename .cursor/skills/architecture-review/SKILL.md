---
name: architecture-review
description: Assess code structure, responsibilities, and boundaries and recommend maintainable architecture without unnecessary abstraction. Use when understanding a codebase or making structural decisions.
---

# Architecture Review

Assess structure, responsibilities, and boundaries; recommend maintainable architecture
without unnecessary abstraction.

## What to check
- Clear module responsibilities and boundaries; low coupling, reasonable cohesion.
- Layering appropriate to the project size — no premature abstraction or over-engineering.
- Consistency with existing patterns (brownfield) or the chosen architecture (greenfield).
- Understandable data flow and state management.
- No obvious maintainability or scalability traps for the project's actual needs.

## Steps
1. Map the relevant modules and how they interact.
2. Evaluate against the checks above, sized to the project — small apps stay simple.
3. Record consequential structural decisions with tradeoffs as ADRs
   (`DECISION_RECORD` template).

## Expected output
A short assessment with concrete, proportional recommendations, plus ADRs for any
consequential choices.

## Related skills
`stack-detection`, `aies-onboard-repository`, `aies-plan-project`.
