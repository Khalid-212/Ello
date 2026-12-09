# Feature — Phone numbers & telephony

> STUB (from `PRD.md` v0.1). Provider choice is an architecture decision for
> `aies-plan-project`; options are listed in `PRD.md` → Constraints.

## Expected behavior *(required)*
Inbound calls to a business's number are answered by that business's AI agent in real
time. A business can either get a number from the platform or keep its existing
number. A cheap testing path exists before full carrier verification.

## User flows *(required)*
- New number: pick US area code → choose available number → assigned → calls route to
  the agent.
- Existing number (decided production path): get an Ello number → enable call
  forwarding (always / when busy / no answer) with the business's carrier, using
  in-app per-carrier instructions → test call.
- Phone-app bridge: **testing spike only**, not a production feature.
- Testing: browser call (exists today) and a trial/low-cost US provider number.

## Acceptance criteria *(required)*
- [ ] A real PSTN call to a platform number reaches the correct business's agent.
- [ ] Forwarded calls are attributed to the right business and keep caller ID where the
  carrier provides it.
- [ ] Provider webhooks are signature-verified; unknown numbers are rejected safely.
- [ ] Call start/end, duration and caller number are recorded per call.

## Error states *(if applicable)*
- AI unavailable → recorded fallback message and voicemail/message capture; staff
  notified.
- Number not assigned to any business → polite rejection, operator alert.

## Scope *(optional)*
- **In scope:** US inbound voice, platform numbers, forwarded calls, usage metering.
- **Out of scope (v1):** live transfer, SMS, non-US numbers, production phone app.

## Dependencies, assumptions & open questions *(optional)*
- Depends on: business accounts, AI voice agent.
- Decided: US market; forwarding for existing numbers; no live transfer in v1.
- [ ] Open question: provider choice (planning step).
- [ ] Open question: audio recording, given all-party-consent states.

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
