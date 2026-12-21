# Feature — Public Line (browser call without login)

> Scoped 2026-12-20 from the owner request. A phone caller is not a signed-in
> member, so the browser Line used to try that experience should be open too.
> **Status:** authorized and built 2026-12-20.

## Decisions *(required)*

- Public callers open a page per business slug: `/call/[slug]`, for example
  `/call/harbor-cafe`.
- A public web call writes real bookings and messages, same as a phone call.
- Only a `LIVE` business accepts a public web call. Phone routing already
  rejects `DRAFT` and `SUSPENDED`.
- Owners and staff keep a signed-in test Line at `/receptionist`, including
  while the business is still `DRAFT`.
- Starting a public call is rate-limited per IP.

## Expected behavior *(required)*

Anyone with the business link can open `/call/[slug]` without signing in, allow
the microphone, and talk to that business's agent. The agent uses the same
catalog, hours, and booking tools as a phone call. The call, transcript, booking,
or message appears on the business dashboard.

The public page is a caller surface. It does not show the console sidebar, voice
picker, or other owner controls. Voice stays on Settings.

## User flows *(required)*

- **Public caller:** open `/call/[slug]` → Answer call → talk → hang up. No
  account.
- **Unknown or not-live slug:** the page says the line is unavailable. No call
  starts.
- **Owner test before go-live:** signed-in member opens `/receptionist` and
  places a test call for their own business, including `DRAFT`.
- **Staff review:** after a public call, a signed-in member sees the call,
  booking, or message on the dashboard.

## Acceptance criteria *(required)*

- [x] **L1** `/call/[slug]` loads without a session and shows that business's
  name and the call controls.
- [x] **L2** An unauthenticated visitor can start a web call for a `LIVE`
  business. The call is stored as `WEB_TEST` against that business.
- [x] **L3** A public call can book or take a message. Those records belong to
  the slug's business only.
- [x] **L4** `DRAFT`, `SUSPENDED`, and unknown slugs cannot start a public call.
- [x] **L5** `/receptionist`, `/api/retell/web-call`, and `/api/voice/session`
  stay signed-in. A member still tests only their own business.
- [x] **L6** The public page has no voice picker, timing controls, or console
  navigation.
- [x] **L7** Public call starts are rate-limited per IP. Over the limit returns
  429 and starts no Retell session.
- [x] **L8** Dashboard, calls, bookings, and settings stay signed-in.

## Permissions *(if applicable)*

- Anyone may open a `LIVE` business public Line and start a call, within the
  rate limit.
- Only a member of that business may use `/receptionist` and the existing
  member call APIs.
- Retell tool and webhook routes stay signature-authenticated.

## Validation *(if applicable)*

- `slug` is the existing unique business slug. Trim and reject empty or unknown
  values.
- Public start accepts only a `LIVE` business id resolved on the server from
  that slug. The client cannot choose another `businessId`.

## Error states *(if applicable)*

- Unknown slug, `DRAFT`, or `SUSPENDED` → unavailable page or 404; no call row
  that can be used to talk.
- Retell not configured → same failure the signed-in Line already shows.
- Rate limit exceeded → 429, no new call.
- Microphone denied → the existing call error on the page.

## Responsive behavior *(if applicable)*

The public call page stays usable at 360 px: business name, Answer / Hang up,
and status remain visible without horizontal overflow.

## Scope *(optional)*

- **In scope:** public `/call/[slug]` page; public start-call API bound to a
  `LIVE` slug; per-IP rate limit; keep the signed-in `/receptionist` test Line;
  tests for auth, tenant binding, LIVE-only, and rate limit.
- **Out of scope:** buying a number, go-live UI, CAPTCHA, changing Retell tool
  auth, making Amharic public, publishing the link from Settings, custom
  domains.

## Data & API *(optional)*

- **Reads:** `getBusinessBySlug`. Public page returns name and slug only.
- **Writes:** new public `POST` that starts the same Retell web-call path as
  today, with a call tenant for that business. Existing member endpoints stay.
- **Rate limit:** in-memory or existing store, keyed by IP + public start path.
  Proposed default: 5 starts per IP per 10 minutes.

## Impact *(required)*

- UI: new public route outside `(console)`; `retell-call.tsx` / `call-line.tsx`
  need a public mode without `VoicePicker`; console `/receptionist` stays.
- Auth: `proxy.ts` must not send `/call/*` to sign-in. `/receptionist` stays
  protected.
- API: new public start route. `apps/web/e2e/auth.spec.ts` still expects
  unauthenticated `/api/voice/session` to return 401.
- Domain: `getBusinessBySlug`, `startRetellWebCall`, call tenant helper.
- Tests: unit/API for LIVE-only, slug binding, rate limit; Playwright public
  page loads signed out; signed-in Line still works.

## Risk *(required)*

- **Medium:** unauthenticated callers can start paid Retell sessions and write
  real bookings or messages for a `LIVE` business.
- Rate limit is required in this pass because that endpoint is public and
  expensive. There is no app rate limit on call start today.
- A guessed slug can call any `LIVE` business. That matches a public phone
  number. `DRAFT` businesses stay closed.
- No production deploy in this pass.

## Tests *(required)*

- Unit: public start resolves slug → LIVE business; rejects DRAFT, SUSPENDED,
  unknown slug; ignores a client-supplied business id.
- Unit: rate limit allows the configured burst and then returns 429.
- E2E: signed-out visit to `/call/[slug]` for a LIVE business shows the call
  page; `/receptionist` still redirects to sign-in; `/api/voice/session` still
  401 when signed out.
- Regression: `npm run test`, `npm run typecheck`, `npm run lint`, existing
  auth Playwright.
- UI: public page at 360 px and desktop.

## Dependencies, assumptions & open questions *(optional)*

- Depends on: Retell web calls, booking tools, business slug, LIVE status.
- Assumption: public Line is English on Retell, matching US phone launch.
  Amharic stays on the signed-in Line / gateway.
- Assumption: the public URL is `/call/[slug]`.
- Assumption: rate limit default is 5 starts per IP per 10 minutes.
- Assumption: owners share the slug link themselves in this pass. Settings does
  not grow a "copy public Line link" control unless asked.
- Open: none after the 2026-12-20 answers.

## Related documents

`PRD.md` · `IMPLEMENTATION_PLAN.md` · `features/ai-voice-agent.md` ·
`features/telephony.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
