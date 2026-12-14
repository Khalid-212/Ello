# Testing Plan — Ello Part 5 (telephony, inbound routing, phone audio)

> **What this is:** an actionable plan for *what* to test, *how*, and the *current
> state*. Prioritize by risk — cover critical and fragile paths first, not everything
> equally. Match the project's existing test tooling.

**Reviewer:** agent  ·  **Date:** 2026-12-10

## Tooling *(required)*
- **Unit/integration:** Vitest (`packages/core`, `packages/telephony`)  ·  **E2E:** Playwright (`apps/web/e2e`)
- **Run commands:** `npm test` · `npm run test:e2e` (after `npm run build`)

## Risk-based priorities *(required)*
- Unsigned / invalid telephony webhooks must 401
- Inbound routing only streams LIVE + ASSIGNED numbers
- Phone tokens are 60s and single-use (`gatewayClaimedAt`)
- Fake adapter must not be used in `NODE_ENV=production`

## Unit tests *(required)*
- [x] Ed25519 webhook signature accept / reject / replay window
- [x] Media connection signature is over `{timestamp}|{stream_url}`
- [x] G.711 μ-law round-trip and 8 kHz → 16 kHz resample
- [x] Telnyx inbound parse of caller, called, forwarded numbers
- [x] Phone token TTL ≤ 60s
- [x] `createTelephonyProviderFromEnv` is Telnyx (fail-closed) in production

## Integration tests *(if applicable)*
- [x] Assigned LIVE number streams; idempotent on `providerCallId`
- [x] Unassigned / DRAFT / SUSPENDED reject + operator log (redacted E.164)
- [x] `claimCallForGateway` succeeds once; replay after claim is `alreadyClaimed`
- [x] Forwarded-from stored on the Call row
- [x] Booking / auth / fake-provider scripted call regressions still pass

## End-to-end tests *(if applicable)*
- [x] Unauthenticated `/api/voice/session`, `/api/calls` return 401
- [x] Unsigned `POST /api/telephony/webhook` returns 401
- [x] Sign up → verify → create business → invite → staff login

## Accessibility tests *(if applicable)*
- [x] N/A for Part 5 (no new UI). Prior auth form labels still covered by Playwright.
- [ ] Full WCAG pass — deferred with dashboard D8 (Part 7)

## Security tests *(if applicable)*
- [x] Invalid webhook signature 401
- [x] Fake inbound route disabled unless `TELEPHONY_FAKE=1` and not production
- [x] Production env does not select the fake telephony adapter

## Visual / responsive tests *(if applicable)*
- [x] N/A — Part 5 is telephony/webhook/gateway, not UI

## Regression *(if applicable)*
- [x] Core 68 tests still pass (booking, auth, tools, voice session)

## Gaps & sign-off *(required)*
- **Not tested (and why):** real PSTN from 2+ US carriers (no Telnyx account);
  kill-AI-mid-call on a phone (P7); gateway drain as a process (P8 SIGTERM);
  Gemini Live phone latency (V8); number purchase UI (P9 / Part 6); GitHub
  Actions CI on the remote.
- **Results:** `npm run lint` pass; `npm run typecheck` pass; `npm test` 68 + 11
  passed; `npm run build` pass; `npm run test:e2e` 2 passed.
- **Date:** 2026-12-10

## Related documents
`FEATURE_SPECIFICATION.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md`
