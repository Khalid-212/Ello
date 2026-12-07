---
name: stack-detection
description: Inspect a project's real languages, frameworks, package manager, test runner, lint/format setup, and data layer so AIES adapts instead of assuming a stack. Use at the start of a task.
---

# Stack Detection

Detect the project's real technologies before acting, so AIES adapts instead of assuming.

## Steps
1. Read dependency manifests: `package.json`, lockfiles (`pnpm-lock.yaml`/`yarn.lock`/
   `package-lock.json`), `requirements.txt`/`pyproject.toml`, `go.mod`, `Gemfile`,
   `pubspec.yaml`, `composer.json`, `*.csproj`, `Cargo.toml`.
2. Identify languages and runtime versions, frameworks, the package manager (from the
   lockfile), and the scripts for build / dev / test / lint.
3. Detect the data layer: ORM/driver dependencies and schema/migration directories
   (e.g. `prisma/`, `migrations/`).
4. Detect test and lint/format tooling (Vitest/Jest/Playwright, ESLint/Prettier, etc.).
5. Note conventions from config (`tsconfig`, lint/format config) and the directory layout.
6. Record findings in `.aies/REPOSITORY_OVERVIEW.md` (brownfield) or confirm the chosen
   stack (greenfield). Mark anything uncertain as an open question — do not guess.

## Expected output
A concise, evidence-based stack summary (languages, frameworks, package manager, scripts,
data layer, test/lint tooling) with file references.

## Ask / stop
- If no recognizable manifest exists, ask the user what the stack is rather than assuming.

## Related skills
`aies-onboard-repository`, `architecture-review`.
