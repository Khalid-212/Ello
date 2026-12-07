---
name: aies-new-project
description: Start a greenfield build — capture the full product idea, surface material ambiguities, and clarify requirements into a PRD. Use at the very beginning of a new project, before any planning or implementation. Does not write code.
---

# AIES: New Project (Discovery)

Capture *what* is being built and *why*, and resolve material unknowns — nothing more.

**When to use:** the user describes a new application/product to build.
**When NOT to use:** existing codebase (use `aies-onboard-repository`); planning
(use `aies-plan-project`); writing code (use `aies-execute-part`).

## Steps
1. **Preserve the full brief.** Record the complete product idea verbatim into
   `.aies/PRD.md` using the PRD template. Never drop context the user gave.
2. **Find the gaps.** Check for missing/contradictory essentials: target users and
   primary jobs, must-have vs nice-to-have scope, success criteria, non-functional
   requirements, constraints, and platforms.
3. **Clarify only what matters.** Ask focused, batched questions for material unknowns
   that would change scope or architecture. Decide reasonable defaults for everything
   else and record them as assumptions (per core rule).
4. **Capture structure.** List core and secondary features; create a stub
   `.aies/features/<slug>.md` per core feature.
5. **Record assumptions, open questions, and product risks** in `.aies/PRD.md`.
6. **Confirm** the captured PRD reflects the user's intent.

## Ask / stop conditions
- Stop and ask when an essential requirement is missing or contradictory.
- Do **not** begin technical planning or implementation. Hand off to `aies-plan-project`.

## Expected outputs
- `.aies/PRD.md` (complete, with assumptions, open questions, risks).
- Stub feature specs under `.aies/features/`.

## Related skills
`aies-plan-project` (next step).
