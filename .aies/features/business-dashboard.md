# Feature — Business dashboard & call records

> STUB (from `PRD.md` v0.1). Today: unauthenticated `/dashboard` for one dealership.
> Marked *assumed core* in the PRD.

## Expected behavior *(required)*
Authenticated staff see their business's calls (outcome, caller, duration, transcript,
optional recording, actions taken), bookings, and follow-ups, and can edit agent
configuration.

## User flows *(required)*
- Staff open dashboard → filter calls by outcome/date → open call → read transcript and
  actions → mark follow-up done.
- Staff view and manage bookings.

## Acceptance criteria *(required)*
- [ ] Only members of the business can see its data.
- [ ] Every call shows outcome, transcript, and tool actions.
- [ ] Usable on mobile and desktop.

## Dependencies, assumptions & open questions *(optional)*
- Depends on: business accounts, telephony, booking system.
- Decided: caller messages ("needs a person") appear as follow-ups here.
- Assumption: staff are notified by email in v1.

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
