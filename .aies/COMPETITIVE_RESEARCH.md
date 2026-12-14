# Competitive research — Wozena (and later Texta)

> Evidence from a live Pro-trial tour of [wozena.com](https://wozena.com) on
> 2026-12-09 (account: Khalid / `sumuresin@gmail.com`). This is **research**, not a
> product decision. It does **not** change Ello v1: inbound AI receptionist, owned
> generic booking, call-forwarding for existing numbers, no in-app billing, human
> hand-off = take a message.
>
> Do not store trial passwords in this repo.

## What Wozena is

A no-code **inbound + outbound** voice platform. Public docs describe it as:
AI co-pilot → conversation flow → deploy to a voice engine → campaigns/manual
calls → post-call analysis → automations that update contacts.

In-app, the product is clearly a **Retell wrapper**:

- Agent builder URLs include `retellModel=gpt-4.1`.
- Phone numbers: “Purchase a number through **Retell**, or import your own from a
  SIP trunk provider.” Limit shown: **0 / 10** numbers.
- SIP import copy: “Twilio, Telnyx, etc.” Fields: E.164 number, termination URI
  (Twilio example `*.pstn.twilio.com`), optional SIP username/password, nickname.
- Settings → API Keys: **Voice Engine API Key** is “Platform Managed”; Enterprise
  can bring your own. **AI Engine** for the co-pilot is **Anthropic Claude**, also
  platform-managed.

Pricing observed in-app + marketing: **Pro trial, 3 days**, then payment required
to keep agents running. Minutes are **pay-as-you-go**; numbers **$2/month** on the
docs homepage. Usage page: weekly voice invoices via **Stripe**; period shown
1–12 Dec 2026 with 3 days remaining. Public list price previously recorded as
Pro **$475/mo** + PAYG minutes.

Real calls were not placed (trial needs a payment method to stay live after 3
days; we did not add one).

## In-app information architecture

Sidebar:

- **Main:** Dashboard, Agents, Campaigns, Contacts, Phone Numbers
- **Operations:** Automations, Calls, Analytics, Integrations, Usage & Billing,
  Settings

Setup checklist (0/4 → 1/4 after creating an agent): **Create an agent → Deploy
your agent → Make a test call → Get a phone number.**

Dashboard KPIs: Active Agents, Calls This Week, Minutes Used, Active Campaigns,
plus Recent Calls / Agents / Activity.

## Agents

Two agent types (changeable later):

1. **Prompt Agent (Recommended)** — “AI co-pilot builds a complete voice agent
   from a single prompt.” Uses: support, scheduling, intake, sales.
2. **Conversation Flow (Advanced)** — visual node-based flow with branching.
   Docs homepage: **11 node types**, drag-and-drop. Calendar integrations
   “enable the **Schedule Appointment** node.” Docs also list an SMS capability
   in the flow. The blank flow builder opens as co-pilot (“Describe your voice
   agent…”) with `1 nodes · 0 edges`; we did not wait for a generated canvas.

Create Prompt Agent wizard: **Type → Template → Finish**.

Templates (each ships with prompt, voice, starter tools):

| Template | Category | Copy |
| --- | --- | --- |
| Build from scratch | — | “Describe it and the AI builds it” |
| Front Desk Receptionist | Receptionist | Greets, FAQs, routes |
| Appointment Scheduler | Booking | Book / reschedule / cancel |
| Customer Support | Support | Troubleshoot + escalate |
| Customer Survey | Survey | NPS in under two minutes |
| HR Screener | HR | Screen candidates, book interviews |
| Medical Receptionist | Receptionist | Appointments, refills, practice FAQs |
| Healthcare FAQ Agent | Support | Hours, services, insurance |
| Lead Reactivation | Outbound | Re-engage cold leads |
| Outreach Dialer | Outbound | Cold-outreach SDR |
| B2B Demo Qualifier | Outbound | BANT + book a demo |

Receptionist template defaults observed:

- Voice: **Marissa (Female, American)** — stored as `11labs-Marissa`
- Model: **GPT-4.1** (recommended)
- Language: **English (US)**
- First line: “Thank you for calling. This is your front desk — how can I help
  you today?”
- Starter tools: `end_call`, `transfer_call` (labelled **Transfer Call · Cold**)
- Structured prompt sections: Role, Personality & Tone, Output Rules, Filler
  Words, Numbers/Dates/Times, Call Flow, Edge Cases, Closing (~600 words)

Voice picker at create time: Adrian, Myra, Paola, Marissa, Nathan, Ryan, plus
OpenAI Alloy / Echo / Shimmer.

In the builder voice catalog: **356 voices** from **11Labs, Cartesia, MiniMax,
xAI** (docs homepage claims 500+). Filters: All / Male / Female.

LLM picker: GPT-4.1, GPT-4.1 Mini, GPT-4.1 Nano, GPT-5, Claude 4.5 Sonnet,
Claude 4.5 Haiku, Gemini 2.5 Flash.

Languages: English (US/UK/AU), Spanish (Spain / Latin America), French, German,
Italian, Portuguese (Brazil), Japanese, Korean, Chinese (Mandarin), Hindi.

Builder chrome (prompt agent): Co-Pilot chat, Edit Prompt, Voice, PCA, Calendar,
Settings. Prompt **Insert** sections: Role & Objective, Personality & Tone,
Output Rules, Filler Words, Number & Data Reading, Call Flow, **Objection
Handling**, **Guardrails & Never Do**, **Escalation Rules**, Confirmation &
Closing.

**Tools catalog:** End Call, Transfer Call, Check Availability, Book Appointment,
Press Digit (DTMF), Custom Webhook. Booking tools require a calendar.

**Calendar:** Cal.com or Calendly only. No first-party diary.

**PCA (post-call analysis)** suggested fields for the receptionist: `call_outcome`
(choice: completed / callback_requested / not_interested / voicemail),
`caller_name` (text), `caller_satisfied` (yes/no), `follow_up_action` (text).
Extracted automatically after each call.

Agent settings drawers: Functions & Tools, Voice Tuning, Interaction, Audio &
Speech, Call Control, Pronunciation, Privacy & Safety, Post-Call Analysis.

Knowledge bases exist as an attachment slot (none on the trial agent).

## Campaigns (outbound)

Empty state: “Manage outbound calling campaigns.” Wizard:
**Setup → Contacts → Mapping → Settings → Launch**. Setup asks for campaign
name, agent, and **from number**. Blocked without a purchased/imported number.

Docs: CSV upload, dynamic variables, retry logic, concurrency, DNC filtering.

## Contacts

Directory with search, CSV import/export, Add Contact. Stages: New, Contacted,
Interested, Qualified, Customer, Not Interested, **Do Not Call**. **DNC Only**
filter. Custom fields (up to 50) apply to contact details, CSV, PCA mapping, and
automation rules. Field types: Text, Number, Date, Dropdown, Toggle.

## Automations

Event-driven rules on contacts. Templates: Hot Lead Follow-Up, DNC Auto-Notify,
Negative Sentiment Alert, Auto-Tag by Custom Field, Re-engage Stale Contacts,
Qualified Lead Pipeline.

Triggers: Disposition Changed, Tag Added, Call Completed, DNC Changed, Custom
Field Changed.

Actions: Add/Remove Tag, Set Disposition, Set Custom Field, Add to Campaign,
Schedule Follow-Up Call, Send Notification.

No SMS action in the in-app action list (SMS appears to live on the call-flow
side, not automations).

## Integrations

- **CRM live:** HubSpot (OAuth; contact sync, call logging, deal creation, field
  mapping), GoHighLevel (OAuth or API key; contact sync, call logging,
  opportunity tracking, tag sync).
- **CRM coming soon:** Salesforce, Pipedrive, Zoho CRM, Close.
- **Calendar:** Cal.com, Calendly (OAuth or API key).
- Copy: credentials AES-256-GCM, server-side, OAuth refresh, opt-in sharing.

## Analytics, usage, settings

- Analytics tabs: Overview, Calls, Agents, Campaigns; Compare; Last 30 days.
  Empty until calls exist.
- Usage: Pro Trial, 0.0 min, $0 pending, daily minutes chart, “View detailed
  call history”.
- Settings tabs: Profile, Billing, API Keys, Integrations, Custom Fields,
  Security. Profile: display name, email (locked), co-pilot model (**Auto**),
  theme, deactivate account.

## What this means for Ello

**Do not copy Wozena as v1.** Ello’s confirmed brief is inbound receptionist +
**owned generic booking** + forwarding existing numbers + message hand-off.
Wozena’s centre of gravity is outbound campaigns, contacts/DNC, and calendar
delegation.

**Keep (already decided, and the tour reinforces it):**

- Own voice gateway (ADR-0002), not a Retell/Vapi wrap.
- Telnyx first (ADR-0003). Wozena’s SIP import is how they bring Telnyx/Twilio
  *into Retell*.
- Own booking engine (ADR-0007). Wozena only books if Cal.com/Calendly is
  connected.

**Steal for v1 UX (no new product scope):**

- Persistent **setup checklist** (agent → test call → number).
- **First-line greeting** as a first-class field, separate from the system
  prompt.
- Structured prompt sections (role, tone, call flow, guardrails, closing).
- Industry **templates** as optional presets on the generic engine (already
  listed as a secondary feature).
- Structured **post-call fields** on every call (outcome, caller name,
  follow-up) — maps to dashboard Part 7, not a CRM.
- Cold transfer exists in Wozena today; Ello v1 still takes a message instead
  (confirmed).

**Later horizon (after inbound v1 / M3), with Texta:**

The owner’s later intent: outbound voice + SMS for ~100k numbers / 20–30
businesses, using **Texta** for the SMS layer. Wozena shows the product shape
to aim at then, not now:

- Outbound campaigns (agent + from-number + contact list + retries + DNC)
- Contact directory, stages, DNC
- Automations (disposition/tag/call-completed → follow-up call or campaign)
- Live transfer
- SMS on the call (Ello: Texta, not Wozena’s node)
- Optional visual flow builder (Ello v1 stays config + prompt + tools)

TCPA, DNC, and A2P 10DLC apply to that later layer. They stay out of v1.

## Not verified

- Live phone call quality, voicemail detection, or Retell latency.
- Full 11 flow-node names on the canvas (docs claim 11; Schedule Appointment
  confirmed in-app; SMS claimed in docs).
- Campaign mapping/retry UI (blocked on having a number).
- Billing/payment method screens (not opened).
- HubSpot / GHL / Cal.com OAuth (not connected).
- Enterprise “bring your own Retell key”.
