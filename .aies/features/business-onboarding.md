# Feature — Business accounts & self-serve onboarding

> Detailed spec (v1, 2026-12-09). Data in Part 2, accounts/teams in Part 3, wizard in
> Part 6. Auth: `ADR-0005-auth.md`; tenancy: `ADR-0006-multi-tenancy.md`.

## Expected behavior *(required)*
Any US business can create an account, set up a workspace, and reach a working
AI-answered phone line through a guided flow in under 15 minutes, without help from
the Ello team.

## User flows *(required)*
- **Sign up:** email + password (or Google) → verify email → create business (name,
  timezone auto-detected from address/ZIP).
- **Wizard (resumable):** 1 Business details & hours → 2 Services → 3 Booking fields
  (defaults shown) → 4 Agent (name, voice, **first-line greeting** incl. AI
  disclosure, FAQ knowledge; optional vertical preset) → 5 Phone: buy a number by
  area code *or* "keep my number" with forwarding instructions → 6 Test call in
  browser → 7 Go live. A persistent checklist (agent → test call → number → live)
  stays visible until complete (Wozena UX, same scope).
- **Team:** owner invites by email with a role → invitee accepts → joins business.
- **Switch business:** a user in several businesses switches the active one.

## Acceptance criteria *(required)*
- [x] **O1** Users can sign up, verify email, log in, log out, and reset a password;
  unverified users cannot create a business.
- [x] **O2** Creating a business makes the creator its `owner` and seeds default
  booking fields, hours (Mon–Fri 9–5) and an agent config.
  *(Built-in name/phone are the default booking fields; custom field defs remain
  the Part 6 wizard.)*
- [x] **O3** Owners/admins can invite by email with role `admin` or `staff`; invites
  expire after 7 days; owners can remove members and change roles; the last owner
  cannot be removed.
- [x] **O4** Every protected page, server action and route rejects unauthenticated
  requests and enforces role per the permissions table.
- [x] **O5** A member of business A cannot read or modify any record of business B
  by any route, action or ID (automated cross-tenant tests).
- [x] **O6** The wizard saves progress per step and resumes where the user left off.
- [x] **O7** A business can't go live until it has: hours, ≥ 1 active service, and an
  agent greeting. *(2026-12-25 owner decision: a phone number is not required.
  Phone routing still answers only a LIVE business with an assigned number.)*
- [x] **O8** The browser test call uses the latest saved config, and the agent answers
  as the business (name, greeting, services). *(Line uses the saved greeting;
  live Retell audio was not placed in this pass.)*
- [ ] **O9** Median time from sign-up to a successful test call is under 15 minutes
  in usability tests with 3 non-technical users.

## Permissions *(if applicable)*
| Action | owner | admin | staff |
| --- | --- | --- | --- |
| Edit business, hours, services, fields, agent | ✓ | ✓ | — |
| Manage numbers, integrations | ✓ | ✓ | — |
| Invite/remove members, change roles | ✓ | ✓ (not owners) | — |
| Delete business | ✓ | — | — |
| View calls, bookings; manage bookings, follow-ups | ✓ | ✓ | ✓ |

## Validation *(if applicable)*
- Business name 2–80 chars; timezone must be a US IANA zone; email RFC-valid;
  password ≥ 10 chars and checked against a breached-password list if supported by
  the auth library.

## Error states *(if applicable)*
- Email already registered → generic "check your email" message (no account
  enumeration).
- Number purchase fails → keep the wizard step open with a retry and the option to
  pick another number.

## Responsive behavior *(if applicable)*
- Wizard usable at 360 px; one column on mobile; progress indicator always visible.

## Dependencies, assumptions & open questions *(optional)*
- Depends on: auth (Part 3), booking engine (Part 2), telephony (Part 5).
- Decided: no billing at sign-up in v1 (usage is metered only).
- [ ] Open question: one business with many locations in v1? (Assumed no.)

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
