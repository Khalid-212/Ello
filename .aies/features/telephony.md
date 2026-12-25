# Feature — Phone numbers & telephony

> Detailed spec (v1, 2026-12-09). Built in Part 5 (number UI in Part 6). Decisions:
> `ADR-0002-voice-runtime.md`, `ADR-0003-telephony-provider.md`.

## Expected behavior *(required)*
Inbound calls to a business's Ello number are answered by that business's AI agent
in real time. Calls can be direct or forwarded from the business's existing number.
A business can buy a US number in the app, or keep its own number via carrier
forwarding.

## User flows *(required)*
- **New number:** pick US area code → choose from available numbers → purchased and
  assigned → calls route to the agent.
- **Keep existing number (decided production path):** business gets an Ello number →
  follows per-carrier forwarding instructions (all calls / busy / no answer) →
  "verify forwarding" places a test call to the business number and confirms it
  reaches Ello.
- **Testing:** browser test call (Part 4) and a low-cost provider number.
- Phone-app bridge: optional spike S1 only, not a feature.

## Acceptance criteria *(required)*
- [ ] **P1** A real PSTN call to an assigned number reaches the correct business's
  agent; first agent audio within 2 s of answer. *(routing + stream start
  implemented; live carrier call not run — no Telnyx account)*
- [x] **P2** Inbound webhooks with a missing or invalid signature are rejected (401)
  and logged; valid ones are idempotent on provider call id.
- [x] **P3** Calls to numbers not assigned to a live business get a polite message and
  hang-up, and the operator is alerted. Calls to a `DRAFT` business are accepted only
  from its members' test calls.
- [x] **P4** Forwarded calls are attributed to the right business and record caller
  number and original called number where the carrier provides them.
  *(unit-tested from Telnyx payload fields; not verified on a real forward)*
- [x] **P5** The gateway accepts media only with a valid, unexpired, single-use call
  token bound to that call.
- [x] **P6** Call start, answer, end, duration, caller number and outcome are recorded.
  Telephony seconds and AI usage are written as `UsageRecord`s.
- [ ] **P7** On AI or gateway failure the caller hears a fallback and is never left
  in silence for more than 5 s (see ai-voice-agent V5). *(same fallback path as
  browser V5; not verified on a phone call)*
- [x] **P8** Gateway deploys drain: no new calls on a shutting-down instance; active
  calls continue until they end or a 15-minute cap. *(implemented; not process-tested)*
- [x] **P9** Admins can search, buy and release numbers in the UI; release requires
  confirmation and is audit-logged. *(Part 6. This pass uses the fake adapter
  unless `NUMBER_PURCHASE_LIVE=1`. Real Telnyx purchase stays off.)*

## Error states *(if applicable)*
- Number purchase failure → shown with retry; nothing assigned.
- Forwarding verification fails → carrier-specific troubleshooting tips.

## Scope *(optional)*
- **In scope:** US inbound voice, platform numbers, forwarded calls, usage metering.
- **Out of scope (v1):** live transfer, SMS, non-US numbers, production phone app.

## Dependencies, assumptions & open questions *(optional)*
- Depends on: business accounts, AI voice agent, gateway.
- Decided: US market; forwarding for existing numbers; no live transfer in v1.
- [ ] Open question: audio recording, given all-party-consent states (default off).
- Owner action: create and fund the telephony provider account (keys go into
  secrets, never the repo).

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
