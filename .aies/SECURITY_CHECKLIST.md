# Security Checklist — `<feature / change name>`

> **What this is:** an actionable, per-change security review. Check each item, or mark
> `N/A` with a one-line reason. Items are concrete behaviors to verify, not aspirations.
> This checklist does **not** replace automated scanning, dependency audits, or human
> review — it complements them.
> **Category tags:** *(required)* = always review · *(if applicable)* = only when the
> project has that surface. Lives at `.aies/SECURITY_CHECKLIST.md` (or per feature).

**Reviewer:** `<name>`  ·  **Date:** `<YYYY-MM-DD>`

## Authentication *(if applicable)*
- [ ] Every protected route/action requires authentication
- [ ] Session/JWT handling is correct: expiry, signature verification, secure storage
- [ ] Auth cookies set `HttpOnly`, `Secure`, and appropriate `SameSite`

## Authorization *(if applicable)*
- [ ] Access checks confirm the user may act on *this specific* resource (no IDOR)
- [ ] No privilege escalation via client-supplied role/permission fields

## Input validation & output handling *(required)*
- [ ] All untrusted input is validated server-side against an explicit schema
- [ ] Output is encoded for its context (HTML/attribute/URL) to prevent XSS
- [ ] Database access uses parameterized queries / ORM bindings (no string-built SQL)

## Data protection *(required)*
- [ ] Only necessary data is returned by APIs (no over-fetching / leaking fields)
- [ ] Sensitive data (PII, credentials) encrypted in transit (TLS) and at rest as needed
- [ ] Errors shown to users reveal no stack traces, secrets, or internal details
- [ ] Logs capture security events without logging secrets or full PII

## Secrets *(required)*
- [ ] No secrets, keys, or tokens in code, logs, or client bundles
- [ ] Secrets read from environment/secret store; `.env` is git-ignored

## APIs & network *(if applicable)*
- [ ] CSRF protection on state-changing requests (cookie-based auth)
- [ ] CORS restricted to known origins (no blanket `*` with credentials)
- [ ] Rate limiting / abuse protection on sensitive or expensive endpoints

## File handling *(if applicable)*
- [ ] Uploads validate type and size; filenames sanitized
- [ ] Files stored outside the web root or served via a controlled handler
- [ ] No user input used directly in filesystem paths (path traversal)

## Dependencies *(required)*
- [ ] New dependencies are reputable and necessary; audit run (`npm audit` / equivalent)
- [ ] No known-vulnerable or unmaintained packages introduced

## Deployment *(if applicable)*
- [ ] Debug flags and verbose errors disabled in production
- [ ] Required secrets/config present in the target environment (not defaulted)
- [ ] Security headers and HTTPS enforced at the edge

## Sign-off *(required)*
- **Outstanding issues:** `<list, or "none">`
- **Accepted risks (with reason):** `<...>`

## Related documents
`FEATURE_SPECIFICATION.md` · `ARCHITECTURE.md` · `TESTING_PLAN.md`
