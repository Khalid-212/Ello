# ADR-0003: Telnyx first, behind a telephony adapter

- **Status:** accepted (owner, 2026-12-09)
- **Date:** 2026-12-09

## Context
v1 needs US numbers bought by API, inbound call webhooks, bidirectional media
streaming to our gateway, and correct handling of forwarded calls. Cost matters, and
so does reliability. SMS (A2P 10DLC) is deferred. The owner flagged Twilio as
expensive and slow to verify.

## Decision
Use Telnyx as the first provider (numbers, Call Control webhooks, media streaming).
Wrap it in a `TelephonyProvider` interface in `packages/telephony` so Twilio can be
added without touching domain code.

## Alternatives considered
- **Twilio** — the most documentation, examples and community support, and mature
  Media Streams. Usually higher per-minute and per-number cost. Kept as the
  documented fallback; if the owner prefers ecosystem maturity over cost, swap the
  order.
- **Plivo, Vonage, SignalWire, Bandwidth** — all viable; no clear advantage for v1.
  Bandwidth suits higher volume later.

## Consequences
- **Positive:** typically lower cost; owns its network in the US; adapter keeps us
  portable. *Verify current pricing before committing — it was not checked for this ADR.*
- **Negative / tradeoffs:** smaller ecosystem than Twilio; media frame format and
  webhook signing are provider-specific (handled in the adapter).
- **Follow-ups:** confirm forwarded-call fields (original called number) are
  available; test forwarding on major US carriers.
