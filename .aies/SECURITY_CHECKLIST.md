# Security Checklist — Part 5 telephony webhooks, tokens, media

> **What this is:** an actionable, per-change security review. Check each item, or mark
> `N/A` with a one-line reason. Items are concrete behaviors to verify, not aspirations.
> This checklist does **not** replace automated scanning, dependency audits, or human
> review — it complements them.
> **Category tags:** *(required)* = always review · *(if applicable)* = only when the
> project has that surface. Lives at `.aies/SECURITY_CHECKLIST.md` (or per feature).

**Reviewer:** agent (Part 5)  ·  **Date:** 2026-12-10

## Authentication *(if applicable)*
- [x] Every protected route/action requires authentication
      (staff APIs unchanged; telephony webhook authenticates by provider signature,
      not a user session)
- [x] Session/JWT handling is correct: expiry, signature verification, secure storage
      (PHONE tokens HMAC, 60s TTL, single-use via `Call.gatewayClaimedAt`)

## Authorization *(if applicable)*
- [x] Access checks confirm the user may act on *this specific* resource (no IDOR)
      (`claimCallForGateway` + `tenantWhere`; PHONE tokens cannot connect on `/call`)
- [x] No privilege escalation via client-supplied role/permission fields
      (call tenant is `{ role: "call", actor: "call" }` derived from the token)

## Input validation & output handling *(required)*
- [x] All untrusted input is validated server-side against an explicit schema
      (Telnyx payload via zod; E.164 via `parseUsE164`; media frames parsed, outbound track ignored)
- [x] Output is encoded for its context (HTML/attribute/URL) to prevent XSS
      (React text encoding; webhook JSON only)
- [x] Database access uses parameterized queries / ORM bindings (no string-built SQL)

## Data protection *(required)*
- [x] Only necessary data is returned by APIs (no over-fetching / leaking fields)
      (webhook returns `callId` after a valid signature; fake inbound is local-only)
- [x] Sensitive data (PII, credentials) encrypted in transit (TLS) and at rest as needed
      (TLS is a deploy concern; phone numbers stored as E.164)
- [x] Errors shown to users reveal no stack traces, secrets, or internal details
- [x] Logs capture security events without logging secrets or full PII
      (operator alerts redact E.164 to `+151***42`; webhook rejects log no body)

## Secrets *(required)*
- [x] No secrets, keys, or tokens in code, logs, or client bundles
- [x] Secrets read from environment/secret store; `.env` is git-ignored
      (`TELNYX_*` optional; fake adapter never selected when `NODE_ENV=production`)

## APIs & network *(if applicable)*
- [x] CSRF protection on state-changing requests (cookie-based auth)
      (webhook is signature-authenticated, not cookie CSRF; staff APIs unchanged)
- [x] CORS restricted to known origins (no blanket `*` with credentials)
      (browser WS origin allowlist; phone `/telephony` skips origin and uses token + optional Telnyx media signature)
- [ ] Rate limiting / abuse protection on sensitive or expensive endpoints
      — not implemented; follow-up for launch hardening (Part 10)

## File handling *(if applicable)*
- [x] N/A — no uploads in this part
- [x] N/A
- [x] N/A

## Dependencies *(required)*
- [x] New dependencies are reputable and necessary; audit run (`npm audit` / equivalent)
      (`@ello/telephony` uses Node `crypto` + existing `zod`; no new third-party telephony SDK)
- [ ] No known-vulnerable or unmaintained packages introduced
      (`npm audit` still reports existing workspace issues; not newly addressed)

## Deployment *(if applicable)*
- [x] Debug flags and verbose errors disabled in production
      (`POST /api/telephony/fake` 404 unless `TELEPHONY_FAKE=1` and not production)
- [x] Required secrets/config present in the target environment (not defaulted)
      (production webhook fail-closed without `TELNYX_PUBLIC_KEY`)
- [ ] Security headers and HTTPS enforced at the edge — hosting/Part 10
- [ ] Staging deploy of web + voice — not done (high-risk; needs explicit approval)

## Sign-off *(required)*
- **Outstanding issues:** no rate limiting on `/api/telephony/webhook`; operator
  alert is stdout not a pager; live Telnyx media signature cannot be verified until
  keys exist; `VOICE_PUBLIC_WS_URL` must match the URL signed into `stream_url`.
- **Accepted risks (with reason):** fake inbound is unsigned by design, gated off
  in production; media signature is skipped when `TELNYX_PUBLIC_KEY` is unset so
  local fake streaming can connect.

## Related documents
`FEATURE_SPECIFICATION.md` · `ARCHITECTURE.md` · `TESTING_PLAN.md`
