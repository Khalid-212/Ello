# Feature — Signed-in landing and auth pages

> Scoped 2026-12-22 from the owner report that a signed-in visit still shows
> the login form, and the landing page still shows Sign in and Get started.
> **Status:** built 2026-12-22. Authorized as the first of four requested changes.

## Decisions *(required)*

- A signed-in visitor can still open the marketing landing page.
- On that page, **Sign in** and **Get started** become **Open desk**.
- `/sign-in` and `/sign-up` redirect a signed-in visitor to the desk.
- `/dashboard` already sends a user with no business to `/onboarding`.

## Expected behavior *(required)*

A signed-out visitor still sees Sign in and Get started on the landing page,
and can open the login and create-account forms.

A signed-in visitor who opens `/` sees the same landing content, with Open desk
in the nav, hero, closing section, and footer. Opening `/sign-in` or `/sign-up`
does not show those forms; the app sends them to `/dashboard`.

## User flows *(required)*

- **Signed out:** `/` → Sign in or Get started → existing auth pages.
- **Signed in, landing:** `/` → Open desk → `/dashboard` (or `/onboarding` if
  the account has no business yet).
- **Signed in, auth pages:** `/sign-in` or `/sign-up` → `/dashboard`.

## Acceptance criteria *(required)*

- [x] **A1** Signed-out `/` still shows Sign in and Get started.
- [x] **A2** Signed-in `/` shows Open desk and does not show Sign in or Get started.
- [x] **A3** Signed-in `/sign-in` redirects to `/dashboard`.
- [x] **A4** Signed-in `/sign-up` redirects to `/dashboard`.
- [x] **A5** A signed-in `next` value on `/sign-in` is used only when it is a
  same-origin path (`/` prefix, not `//`).
- [x] **A6** Signed-out `/dashboard` still redirects to `/sign-in`.

## Permissions *(if applicable)*

- Session detection uses the existing Better Auth server session.
- Landing remains public. Desk routes stay protected.

## Scope *(optional)*

- **In scope:** landing CTAs; signed-in redirects on `/sign-in` and `/sign-up`.
- **Out of scope:** AI writing, cafe menu, public Line sharing, forgot-password
  and reset-password pages, changing dashboard authorization.

## Impact *(required)*

- UI: `apps/web/src/app/page.tsx`
- Auth: `apps/web/src/app/sign-in/page.tsx`, `sign-up/page.tsx`,
  `apps/web/src/lib/session.ts`
- Tests: `apps/web/e2e/auth.spec.ts`

## Risk *(required)*

- **Low:** public landing becomes request-time because it reads the session.
  Follow the existing `instant = false` pattern used by other session pages.
- Open redirect if `next` is trusted without a path check.

## Tests *(required)*

- E2E: signed-out landing CTAs; signed-in landing Open desk; signed-in
  `/sign-in` and `/sign-up` leave the forms.
- Regression: existing unauthenticated dashboard redirect.

## Related documents

`PRD.md` · `features/business-onboarding.md` · `PROJECT_STATUS.md`
