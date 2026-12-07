---
name: security-review
description: Identify and prevent common vulnerabilities and insecure implementation patterns (authz, injection, secrets, unsafe input handling) in changed code. Use before delivering non-trivial changes.
---

# Security Review

Find and prevent common vulnerabilities in the code being changed. This is a review
*method*, not a runtime control — pair it with automated scanners, dependency audits, and
human review. See the `SECURITY_CHECKLIST` template for the full item list.

## Categories (review those that apply)
- **Authentication** — protected routes/actions require auth; sessions/tokens handled
  correctly (expiry, signature, secure storage).
- **Authorization** — every action verifies the caller may access/modify *this* resource
  (no IDOR); no privilege escalation via client-supplied role/permission fields.
- **Input validation** — all untrusted input validated server-side; output encoded for
  its context (XSS); parameterized queries / ORM bindings (no string-built SQL).
- **Secrets** — none in code, logs, or client bundles; read from env/secret store.
- **Data protection** — least data exposed; PII/credentials protected in transit and at
  rest; errors leak no internals.
- **APIs & network** — CSRF on state-changing cookie-auth requests; CORS restricted;
  rate limiting on sensitive/expensive endpoints.
- **File handling** — validate upload type/size; no user input in filesystem paths
  (path traversal).
- **Dependencies** — new dependencies reputable and necessary; audit for known vulns.

## Steps
1. Identify the attack surface the change introduces or touches.
2. Walk the applicable categories above against the diff.
3. Report issues with severity and `file:line`, with concrete fixes.

## Expected output
A list of security findings (severity + file reference + fix), or an explicit "no issues
found in the reviewed categories".

## Related skills
`aies-review-change`, `aies-release-check`; the `security-review`/`bugbot` subagents.
