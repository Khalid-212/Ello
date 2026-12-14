# Product Requirements — Ello: AI phone receptionist platform

> Product source of truth — *what* we are building and *why*. Technical decisions
> belong in `ARCHITECTURE.md` (next step: `aies-plan-project`).
> **Mode:** brownfield. The current repo is a single-business web demo (see
> `REPOSITORY_OVERVIEW.md`). This PRD describes the full product the demo grows into.
> **Status:** v0.4 (2026-12-11) — **scope change:** Ello becomes an inbound
> *and* outbound AI calling platform. Outbound campaigns (AI calls to Texta
> subscribers about offers) are pulled forward to the next major part. Retell is
> the voice engine (ADR-0009). Texta starts with CSV import/export. Where older
> sections below say "outbound is post-v1" or "not a Retell wrap", v0.4 wins.
> v0.3 (2026-12-09): Wozena research in `COMPETITIVE_RESEARCH.md`. Items marked *(assumed)*
> are defaults awaiting confirmation. The owner's original brief is preserved
> verbatim in the appendix.

## Decisions (confirmed 2026-12-07)

- **Launch market: United States.** US numbers, USD, US time zones, English first.
- **Existing numbers: carrier call forwarding** to an Ello number. A phone-app bridge
is a time-boxed testing spike only, not a production feature.
- **Billing: not in v1.** Pilot businesses are free or billed manually; usage is still
metered so pricing can be set later.
- **Launch vertical: generic booking for any business.** One configurable booking
engine; vertical templates (dealership, salon, mechanic) are optional presets.
- **Human hand-off in v1: take a message and notify staff.** Live call transfer is
deferred.
- **Later (post-v1): outbound voice + SMS** for ~100k numbers / 20–30 businesses,
  using **Texta** for SMS. Shape informed by a Wozena trial (campaigns, contacts/DNC,
  automations). Not in v1. Details: `COMPETITIVE_RESEARCH.md`.

## Outbound campaigns (v0.4, 2026-12-11)

- **What:** a business picks a filtered set of contacts (from a Texta CSV export),
  writes an offer (discount, code, pre-order, loyalty reward), and an AI agent calls
  each contact to deliver it, answer questions, and record the outcome. It is the
  phone version of a Texta SMS campaign, for people who ignore texts.
- **Ello is not becoming Texta.** Texta stays the SMS and subscriber tool. Ello
  imports segments from Texta and exports outcomes and opt-outs back (CSV first,
  API later if Texta adds one).
- **Outcomes per call:** answered / voicemail / no answer / interested /
  not interested / opted out / callback requested / redeemed (if known).
- **Compliance is part of the feature, not an add-on:** AI voices count as
  "artificial voice" under the TCPA (FCC, 2024). Marketing calls to mobiles need
  prior express *written* consent covering AI calls; an SMS-only opt-in is not
  enough. Every call identifies the business and offers an immediate opt-out.
  National and internal DNC scrub, calling hours 8am–9pm in the contact's local
  time, state rules. Consent evidence is stored per contact. Owner obtains a TCPA
  legal review before the first live campaign.
- **Voice engine:** Retell (ADR-0009). Numbers stay on Ello's Telnyx account.
- Inbound reception stays a core use case; the product is now "AI calls, both
  directions", not "US inbound receptionist" only.

## Competitive context (2026-12-09)

Wozena is a no-code inbound+outbound voice product wrapping **Retell**: prompt or
11-node flow agents, ElevenLabs/Cartesia/etc. voices, Cal.com/Calendly booking,
HubSpot/GHL, outbound campaigns, contacts/DNC, PCA, automations. Pro trial is 3
days; numbers $2/mo; minutes PAYG.

Ello does **not** become Wozena. Differentiation that stays:

- Own booking engine (not calendar-only).
- Own Telnyx + voice gateway (not a Retell wrap).
- Existing numbers via **call forwarding** (not only SIP-into-Retell).
- v1 is inbound receptionist; outbound/campaigns wait for the Texta layer.

UX worth copying *inside* existing v1 features (not new products): a 4-step setup
checklist, first-line greeting as its own field, structured prompt sections,
industry templates as presets, structured post-call outcome fields.

## Purpose *(required)*

Ello is a multi-tenant platform where any business can sign up, get (or connect) a
phone number, and have an AI agent answer its calls. The agent talks naturally with
callers, answers questions from the business's own data, and takes actions — booking
appointments, looking up stock in the business's systems, and more — so the business
never misses a call or a booking. Onboarding must be as close to self-serve and
instant as possible.

## Background — what exists today

The MVP (this repo) has been tested and received positive feedback. It is a web-only
demo of one hard-coded UK car dealership ("AutoCare Motors", Manchester):

- Browser microphone ↔ **Gemini Live** (`gemini-2.5-flash-native-audio-latest`) via
ephemeral tokens; English and Amharic.
- Server-side tools: business info, list services, check availability, create booking,
end call. Data in **PostgreSQL via Prisma 7**; app is **Next.js 16 / React 19**.
- Staff `/dashboard` showing calls, transcripts and bookings.
- No phone network, no accounts/auth, no multi-tenancy, no tests.

Product implication: the conversation + tool loop is proven; telephony, tenancy,
configurability, integrations and production hardening are not.

## Problems *(required)*

- Small and mid-size businesses miss calls (busy, after hours, short-staffed) and lose
bookings and sales as a result.
- Hiring receptionists or call centres is expensive; existing IVR menus frustrate callers.
- Callers ask questions whose answers live in the business's systems (e.g. "Do you have
a 2025 Toyota Camry in stock?"), which a generic bot cannot answer.
- Booking-based businesses (salons, mechanics, clinics, dealerships) need the same core
booking flow but collect different details per business type.
- Existing voice-AI setups need technical effort (telephony provisioning, carrier
verification, prompt engineering) that a typical business owner cannot do.

## Target users *(required)*

- **Business owner / admin** — signs up, configures the business (hours, services,
booking fields, knowledge, integrations), chooses or connects a number, reviews
results. Needs: set up in minutes without technical help.
- **Business staff** — sees calls, transcripts, bookings, and callers who need a
human follow-up. Needs: trust what the AI did and act on it.
- **Caller (end customer)** — phones the business. Needs: quick answers and a booking
or resolution without waiting or navigating menus.
- **Platform operator (Ello team)** — manages tenants, numbers, usage, costs and
incidents. Needs: visibility and control across all businesses.

Launch target: any US booking-based business (generic). Verticals named in the brief —  
car dealerships (service desk + inventory),  beauty salons, mechanic shops — are  
examples the generic engine must handle.

## Requirements — core features *(required)*

1. **Business accounts & self-serve onboarding** — sign up, create a business

   workspace, guided setup, team members. → `.aies/features/business-onboarding.md`
2. **Phone numbers & telephony** — get a US platform number, or keep the business's

   existing number via call forwarding; inbound calls routed to the AI; a low-cost
    path for testing.
    → `.aies/features/telephony.md`
3. **AI voice agent** — real-time natural conversation, per-business persona,

   language, greeting and knowledge; grounded answers only; AI provider swappable.
    → `.aies/features/ai-voice-agent.md`
4. **Tool calling (agent actions)** — a framework of actions the agent can take during

   a call, enabled per business. → `.aies/features/agent-tools.md`
5. **Booking system** — one generic availability and appointment engine with

   per-business configurable services, hours and booking fields.
    → `.aies/features/booking-system.md`
6. **Integrations** — connect the agent to a business's external systems (e.g. dealer

   inventory, existing calendars/CRMs) for live lookups and actions.
    → `.aies/features/integrations.md`
7. **Business dashboard & call records** — calls, recordings/transcripts, outcomes,

   bookings, follow-ups. *(assumed core — the MVP already has a basic version)*
    → `.aies/features/business-dashboard.md`

## Non-goals *(required)*

Confirmed:

- In-platform billing, plans and payments (v1) — pilots are free/manual; usage is
metered only.
- Live call transfer to a human (v1) — message-taking + staff notification instead.
- Non-US markets at launch (numbers, currency, compliance) — later expansion.
- Production phone-app call bridge — forwarding covers "keep your number".
- Wrapping Retell/Vapi/Bland as the production voice runtime — rejected for v1
  (ADR-0002). Wozena is that wrap; we are not.

Assumed — confirm or move into scope:

- Outbound calling campaigns / AI cold-calling — inbound reception is the v1
  product. Outbound is an explicit **later** phase (Texta + campaigns/DNC), not a
  silent v1 expansion.
- Building our own carrier or telephony network — we use providers.
- Training our own speech or language models.
- A full CRM, inventory or POS system — we integrate with those, we don't replace them.
- Native business mobile app for managing the account (web dashboard first) — except
any companion app required by the "connect your own phone" option.
- Self-serve custom code/plugins by businesses in v1 — integrations are built by us or
configured from templates.

## Open questions *(required)*

Resolved 2026-12-07: launch market, existing-number approach, billing, launch
vertical, human hand-off (see "Decisions").

Still open (defaults recorded as assumptions until answered):

- [ ] Languages at launch: English only, or English + Spanish? Amharic (in the demo)
  is assumed dropped for the US launch.
- [ ] Call recording — store audio, or transcripts only? Several US states require
  all-party consent, so recording needs a disclosure greeting.
- [ ] SMS confirmations/reminders in v1? In the US this needs A2P 10DLC brand/campaign
  registration (adds onboarding time), so it is assumed v1.1.
- [ ] How staff are notified of messages/follow-ups: email only (assumed), or SMS/push?
- [ ] Which external systems do pilot businesses use (calendars, CRMs, inventory)?
- [ ] Are the turn-based `/api/chat` and `/api/voice/*` routes in the demo still needed?
- [ ] Does the demo's UK dealership data need preserving, or can it be replaced by US
  sample data?

## User journeys *(optional)*

- **Onboard a business:** sign up → name, US location, timezone, hours → review
services and the default booking fields (name, phone, service, time) and add any
custom fields → set agent name, voice, greeting → choose a new Ello number *or*
forward the existing number → place a test call → go live.
- **Caller books an appointment:** caller dials → AI greets as the business → caller
asks for a service → AI checks availability → collects the business's required
fields one at a time → confirms back → books → (optional SMS confirmation) → staff
see it on the dashboard.
- **Caller asks about stock (dealership):** caller asks "any 2025 Camrys?" → AI calls
the inventory integration → answers only from returned data → offers a test drive
booking or a call-back.
- **Keep an existing number:** business gets an Ello number → turns on call forwarding
(all calls, or busy/no-answer) with its carrier → places a test call → live.
- **Caller needs a person:** AI recognises the request → takes a message (name,
number, reason) → staff are notified with the message and transcript.
- **Staff review the day:** open dashboard → see calls by outcome → read transcript →
handle follow-ups → adjust agent knowledge if the AI got something wrong.

## Secondary features *(optional)*

- SMS confirmations and reminders for bookings (needs US A2P 10DLC registration).
- Live call transfer to staff (Wozena ships cold transfer today; Ello v1 still
  takes a message).
- Vertical presets (dealership, salon, mechanic) on top of the generic engine —
  Wozena’s receptionist/booking/support templates are the UX reference.
- In-platform billing (subscription and/or usage).
- Spanish and other languages.
- Call summaries, tagging, and analytics (call volume, booking conversion, missed
intents). Structured post-call fields (outcome, caller name, follow-up) belong
with the dashboard, not a CRM.
- Multiple languages per business, auto-detected per caller.
- Multiple locations per business; multiple numbers per business.
- Usage-based billing and plans.
- Knowledge base from documents / website import.
- Platform-operator admin console.
- **Post-v1 / Texta layer:** outbound campaigns, contact directory + DNC,
  event-driven automations, SMS on the call via Texta. TCPA/DNC/10DLC required.

## Constraints *(optional)*

- **Budget:** currently near-zero cost (Gemini via the owner's existing Google access).
Testing must stay cheap; production costs must be tracked per call/minute.
- **Telephony onboarding friction:** Twilio and similar carriers require number
regulatory/KYC verification that can take days to weeks per country. Onboarding must
be designed around this (e.g. pre-verified number pools, or forwarding to a number
we already own).
- **Existing stack** (to keep unless planning finds a reason to change): Next.js 16,
React 19, TypeScript strict, PostgreSQL + Prisma 7, `@google/genai`.
- **Provider options to evaluate in planning** (not decisions):
  - *Telephony:* Twilio, Telnyx, Plivo, Vonage, SignalWire, Bandwidth; or voice-agent
  platforms that bundle telephony + AI orchestration (e.g. Vapi, Retell, LiveKit
  Agents/SIP, Pipecat).
  - *Realtime AI:* Gemini Live (current), OpenAI Realtime, or a cascaded pipeline
  (speech-to-text + LLM + text-to-speech providers). The product requires the
  provider to be swappable.
  - *Testing path:* browser calling (exists), a trial/low-cost US provider number,
  and call forwarding from a personal phone to that number.
- **US regulation to design for:** caller-ID/STIR-SHAKEN handled by the provider;
A2P 10DLC registration before any business SMS; all-party recording consent in some
states; TCPA rules if outbound calls/SMS are ever added; AI disclosure laws that are
still evolving by state.

## Non-functional requirements *(optional)*

"Production-ready from day one" means, at minimum:

- **Tenant isolation:** every record and every API call scoped to a business; no
cross-tenant data access. Authenticated, role-based access for dashboards and APIs.
- **Security:** no unauthenticated write endpoints; secrets and integration
credentials encrypted at rest; telephony webhooks signature-verified; audit log of
configuration changes.
- **Conversation latency:** caller should hear a response within ~1 second of
finishing speaking in normal conditions *(assumed target)*.
- **Reliability:** if the AI or an integration fails mid-call, the caller gets a
graceful fallback (message taken / transfer / apology), never dead air. Calls must
not be silently dropped.
- **Accuracy:** the agent states only facts from business data or tool results; never
confirms an action that did not succeed (rule already in the MVP prompt).
- **Privacy & compliance:** US privacy and consent rules (state recording-consent laws,
state privacy laws such as CCPA); recording/AI disclosure where required; data
retention policy.
- **Usage metering:** minutes, calls and AI/telephony cost recorded per business from
day one, even though billing is out of v1.
- **Observability:** per-call traces (audio/AI/tool events), error alerting, and
per-tenant usage and cost metrics.
- **Correct time handling:** availability computed in each business's timezone.
- **Quality gates:** automated tests, lint, type checks, and CI from the start.
- **Responsive dashboard:** usable on mobile and desktop.

## Success metrics *(optional)*

*(Assumed targets — to confirm.)*

- New business goes from sign-up to a working test call in under 15 minutes (with a
platform number or call forwarding).
- ≥ 90% of calls end with the caller's intent handled (answered, booked, or message
taken) without human intervention.
- 0 false booking confirmations (booking stated but not recorded).
- Median AI response latency ≤ 1 s; call failure rate < 1%.
- Pilot businesses retained after 30 days.

## Assumptions & risks *(optional)*

Assumptions:

- Assumption: inbound calls only for v1. Outbound + Texta SMS is a later phase
  after a working inbound receptionist (see Decisions).
- Assumption: web dashboard is the business-facing app for v1.
- Assumption: English-only at launch; Amharic dropped for the US launch.
- Assumption: staff notifications by email in v1.
- Assumption: SMS deferred to v1.1 because of A2P 10DLC registration time.
- Assumption: integrations in v1 are built per pilot customer (or a generic
REST/webhook connector), not a public marketplace.
- Assumption: the existing Next.js/Prisma/Postgres stack is kept and the demo code is
restructured rather than thrown away.
- Assumption: transcripts are stored for every call; audio recording is opt-in per
business.

Risks:

- Risk: **"Connect phone via a mobile app" may not be feasible.** Android restricts
third-party apps from capturing or injecting audio on cellular calls (requires
system/privileged or rooted devices), and iOS does not allow it at all. —
mitigation (decided): carrier **call forwarding** is the production path; any
phone-app/GSM-gateway idea is a time-boxed testing spike only.
- Risk: some carriers/plans handle conditional forwarding differently or strip caller
ID. — mitigation: test forwarding on major US carriers (and VoIP business lines) early;
per-carrier setup instructions in onboarding.
- Risk: telephony verification delays block self-serve onboarding. — mitigation: US
voice numbers are typically quick to provision; keep SMS (10DLC) out of the
critical onboarding path.
- Risk: AI provider cost, pricing, or model changes. — mitigation: provider-agnostic
voice-agent layer; per-call cost tracking.
- Risk: hallucinated answers or bookings damage a business's reputation. — mitigation:
tool-grounded answers, confirmation only on tool success, transcripts for review.
- Risk: real-time audio over phone networks (8 kHz codecs, jitter) performs worse than
the browser demo. — mitigation: test over real phone lines early.
- Risk: US AI-disclosure and recording-consent rules differ by state and are changing.
— mitigation: configurable disclosure greeting; recording off by default.
- Risk: a fully generic engine is harder to make feel "ready" for any one business. —
mitigation: sensible default booking fields (name, phone, service, time) and an easy
field editor; vertical presets later.
- Risk: scope is large; "production-ready" across all features could delay launch. —
mitigation: phased plan in `IMPLEMENTATION_PLAN.md` with a thin end-to-end slice
(one tenant, one real phone number, bookings) first.

## Related documents

`REPOSITORY_OVERVIEW.md` · `ARCHITECTURE.md` · `IMPLEMENTATION_PLAN.md` ·
`COMPETITIVE_RESEARCH.md` · `.aies/features/` · `PROJECT_STATUS.md`

---

## Appendix — original brief (verbatim, 2026-12-07)

> So, um I want you to, first check the project, the structure. And the general way it's organized. The current tools I'm using. And so the plan is to make this project, since I've already tested the MVP. And I have received a lot of good feedback. So based on that feedback, I'm going to be building the entire project. So what I'm going to do is, so the current project is a very simple demo because I was just, you know, I made it as just a simple test project. But there are a couple of things that I, like want the platform to have. And like the general, I'll give you the general idea of what the platform should look like. The first thing is the platform is a general platform where any business can come in or can be onboarded into the platform. And they can, so we can go, they can get a phone number or add their own phone number. And they can have an AI that answers their calls and does some actions based on the information it receives from the phone call or from the caller. So this is the general idea. But when we come to the specifics, so for example for the phone calling and the ability of the platform, of the platform being able to handle phone calls. The default option, which a lot of people recommend is Twilio because it has the ability to do voice calling on the platform. And the platform will facilitate that part. So if I want to integrate voice calling to my platform, whether I'm personally answering the calls or it's a computer or it's an AI that's answering the calls, I assume Twilio probably can handle that part. So like it's gives you the ability to send SMS messages through numbers on your platform. It should also be able to do that like the phone calling as well. So other than Twilio, I do not know any other good alternative, but there probably are better or good alternatives, especially when coming to specifically voice calling. Twilio is a bit expensive and the process like verification and stuff takes a lot of time. So if there are other platforms, especially for the testing phase, if there are other platforms or other workarounds where I could use like some kind of app installed on an Android phone or an iOS phone where it can receive when the phone receives a call, it can automatically answer it and it can connect the AI to the call and the AI can do the conversation part. So if there are this kind of approaches, especially when doing testing initially, this is going to be very useful. And for production stuff, proper platforms that actually do this stuff could be useful. So let's do this. Other than that, there are also, there's, when, so on the general idea of the platform, so we have the voice calling. And the next one is the AI part. Currently I'm using Gemini Live. I've heard GPT is also like the OpenAI ChatGPT, GPT Live I think is also very good. And there are probably other competitors as well that might be better than this. But currently due to the ease of accessing it and because I also have Gemini Pro account, I'm able to use the AI and test this idea without spending a lot of money, almost for free. So I'm currently not paying for anything now. And yeah, so if there are better alternatives, especially in the long run, I'd like to explore those options as well. And finally, once we have that AI part figured out, the next one is the tool calling and integrations. So tool calling integrations could be done like are basically actions that are going to be taken by the AI are basically what tool calling is. And integrations, especially for example if we use car dealership as an example, car dealership might be using some software to manage their inventory. And they might want to integrate our platform onto their system. And use AI to respond to calls and be able to answer those calls and give the users or the caller information regarding what they want. So for example if they want to know if they have any Toyota Camrys 2025 version available in stock currently. We would basically have to have some kind of integration with their internal stock management system. And give them proper response which is going to be very useful. So that is the integration part. And the tool calling is, for example, if they want to schedule an appointment or something, we would have systems, for example an appointment setting system where the platform itself would have that system. And it would like for example the customer might like list their available times and the platform would book them meetings on the available time that and like set that time as booked. So yeah, basically the booking system. It could be an appointment booking. It could be meeting. It could be different type of stuff. So for example for a beauty salon, it would have the caller's name, the phone number, the type of service they want, and so on and so forth. And for a mechanic shop, it would be the caller's name, their phone number, what kind of maintenance service they want, and what time they're coming. These are like the booking type of businesses or businesses that you would need booking for have probably similar, more of a similar kind of structure. So it's not going to be very challenging once we have that general booking flow. We just need to customize the information that are going to be entered when booking for them. So this is one of the things. So I want this to be, I want this platform to be as easy as possible to onboard businesses. So for example if a business wants to onboard on this platform today, they just come in, create an account, choose a phone number. It's probably going to be choose a phone number. But if it's possible, even connect a phone number. So they'd have some kind of a mobile app or something and they'd have that phone number on that mobile app, on that phone. And they'd give access to that mobile app to be able to answer calls on their behalf. And as long as the phone is connected to the internet, the AI would be able to discuss the information or would be able to handle the calls in general. So we have this as a baseline or as a general structure of what I want the platform to be like. So check the current status of the app, the tools that I'm currently using, the structure of the project, the folder structure and stuff. And once we have all of that properly set up, once we have figured out that, we will transform the project into a proper structured system where it's properly production ready from day one. And we'll keep iterating and adding more and more features as the requests come in, as testing continues. We'll be adding more and more features. But for now, this is the entire idea of the platform.
