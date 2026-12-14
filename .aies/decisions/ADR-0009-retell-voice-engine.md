# ADR-0009: Retell as the voice engine; Ello keeps the product layer

- **Status:** accepted (owner, 2026-12-11). Supersedes ADR-0002 for production
  calls.
- **Date:** 2026-12-11
- **Deciders:** owner

## Context
The owner pulled outbound campaigns forward (AI calls to Texta subscribers about
offers). That adds a dialer, voicemail detection, concurrency control and much
harder turn-taking (strangers interrupt and hang up fast). Our own gateway
(ADR-0002) is built and tested in code but has never taken a real PSTN call; the
Gemini native-audio model is a preview model; there is no load test, failover or
monitoring yet. Wozena, a comparable product, runs on Retell.

Published prices checked 2026-12-11 (verify before budgeting):

| | Own gateway (Telnyx + Gemini Live) | Retell on our Telnyx SIP |
| --- | --- | --- |
| Telephony | ~$0.0105/min | ~$0.007/min (carrier only) |
| AI | ~$0.02–0.05/min (audio tokens; grows with call length) | $0.055 infra + $0.008–0.035 LLM + $0.015 voice |
| Total | ~$0.03–0.06/min | ~$0.085–0.12/min |

The difference is ~$100/month at 2k minutes and ~$2.5–4k/month at campaign volume
(50–60k minutes).

## Decision
Use **Retell** for the live conversation (speech recognition, turn-taking, voice,
voicemail detection, batch outbound dialing). **Ello owns everything around it:**
tenants, agent configuration, booking engine and tools, campaigns, contacts,
consent and DNC, Texta CSV import/export, call records, outcomes and the dashboard.

- **Amended 2026-12-11 (owner):** phone numbers are **bought through Retell**
  (US/Canada) so setup is one step, and businesses will later buy their number
  inside Ello through the Retell API. Telnyx over SIP stays possible for porting
  existing numbers or cutting cost at volume. Owner reasons for Retell: its
  `tell-1` LLM, a proper API and docs, in-app number purchase, and fixing the
  latency and robotic feel of the Gemini preview model.
- Retell does not support Amharic. Retell handles English calls; Amharic browser
  tests stay on the own gateway until a supported option exists.
- Each business (and each campaign script) maps to a Retell agent that Ello creates
  and updates through the Retell API from `AgentConfig`. Ello is the source of truth.
- Ello tools (availability, booking, message-taking) are exposed to Retell as
  **custom function webhooks**, verified with Retell's request signature, rate
  limited, and run under the same `TenantContext` rules as before.
- Retell call webhooks (`call_started`, `call_ended`, `call_analyzed`) write
  `Call`, `CallEvent` (transcript) and usage records.
- Browser test calls use Retell web calls.
- Retell sits behind a **voice-engine adapter** in `packages/core`, so the own
  gateway (`apps/voice`, kept in the repo, not deployed) can return later when
  volume makes the cost difference worth it.

## Alternatives considered
- **Keep the own gateway (ADR-0002)** — lowest cost per minute and full control,
  but unproven on real phone lines, and outbound would need a dialer and voicemail
  detection built in-house. Deferred, not deleted.
- **Head-to-head test first** — recommended, declined by the owner in favour of
  reliability now.
- **Vapi / Bland / Telnyx AI agents** — similar managed platforms; Retell chosen for
  maturity, batch calling and the Wozena precedent.

## Consequences
- **Positive:** production-grade turn-taking, voicemail detection and batch
  dialing now; less infrastructure to run; faster path to the first campaign.
- **Negative / tradeoffs:** roughly double the per-minute cost; tools become
  public webhooks (signature verification and rate limits are mandatory);
  transcripts and audio pass through a third party (needs a DPA and retention
  settings); we depend on Retell's pricing and roadmap.
- **Follow-ups:** Retell account and API key (owner); a Retell number for real
  phone tests (paid, needs explicit approval); voice-engine adapter; Retell webhook routes; update
  `SECURITY_CHECKLIST.md` for the new webhooks; TCPA review before any outbound
  campaign.

## Related
`ADR-0002-voice-runtime.md` (superseded for production) ·
`ADR-0003-telephony-provider.md` (Telnyx still the carrier) · `PRD.md` v0.4 ·
`IMPLEMENTATION_PLAN.md` v0.4
