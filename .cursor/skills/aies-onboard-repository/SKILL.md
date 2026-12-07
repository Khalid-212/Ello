---
name: aies-onboard-repository
description: Investigate an existing or unfamiliar codebase and produce an evidence-based architecture overview before changing anything. Use when first working on a brownfield project. Read-only — does not modify code.
---

# AIES: Onboard Repository

Understand the system from evidence before touching it.

**When to use:** starting work on an existing/unfamiliar repository.
**When NOT to use:** the repo is already understood this session; scoping a specific
change (`aies-scope-change`).

## Steps
1. **Detect the stack** with `stack-detection`: languages, frameworks, package manager,
   and the build/dev/test/lint scripts.
2. **Map the structure** — key directories and their responsibilities; locate entry
   points and how to build/run locally. For large repos, use the `explore` subagent.
3. **Data layer** — databases, ORM, where schema and migrations live.
4. **Auth & integrations** — authentication/authorization approach and external services.
5. **Tests** — frameworks, where tests live, how to run them.
6. **Conventions & gotchas** — patterns to preserve, fragile areas, and tech debt.
7. **Base every claim on evidence** (cite files). Mark anything uncertain as an open
   question rather than guessing.
8. **Write `.aies/REPOSITORY_OVERVIEW.md`** (and `.aies/ARCHITECTURE.md` if useful).

## Ask / stop conditions
- Do not modify code during onboarding; this is read-only.
- Ask only when a key unknown blocks the intended work.

## Expected outputs
- `.aies/REPOSITORY_OVERVIEW.md`, evidence-based and current.

## Related skills
`stack-detection`, `architecture-review`, `aies-scope-change` (for a specific change).
