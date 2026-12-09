# Feature — Business accounts & self-serve onboarding

> STUB (from `PRD.md` v0.1). Detail and acceptance criteria are completed during
> `aies-plan-project`.

## Expected behavior *(required)*
Any business can create an account, set up a business workspace, and reach a working
AI-answered phone line through a guided flow without help from the Ello team.

## User flows *(required)*
- Sign up: create account → verify email → create business workspace.
- Guided setup: name, US location, timezone, hours → services and booking fields
  (generic defaults) → agent persona (name, voice, greeting) → number: new Ello number
  or forward existing number (see `telephony.md`) → test call → go live.
- Team: owner invites staff with a role.

## Acceptance criteria *(required)*
- [ ] A new business can complete setup and receive a test call with no operator action
  (when a platform number is used).
- [ ] All business data is isolated to its workspace.
- [ ] Owner and staff roles are enforced server-side.

## Permissions *(if applicable)*
- Owner/admin: configure everything, manage team, numbers, integrations.
- Staff: view calls/bookings, manage bookings. *(assumed)*
- Platform operator: view/manage all tenants.

## Dependencies, assumptions & open questions *(optional)*
- Depends on: authentication, multi-tenant data model.
- Decided: no billing at sign-up in v1 (usage is metered only).
- [ ] Open question: one business with many locations in v1?

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
