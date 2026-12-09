# Feature — Integrations with business systems

> Detailed spec (v1, 2026-12-09). Built in Part 8.

## Expected behavior *(required)*
The agent can query a business's own systems during a call (e.g. "Do you have a 2025
Toyota Camry in stock?") and answer only from the returned data. v1 provides a
generic REST connector configured by admins, plus bespoke connectors for named pilot
customers.

## User flows *(required)*
- Admin adds a REST integration: base URL, auth (API key header / bearer / basic),
  one or more **lookups** (name, description for the agent, method, path template,
  input parameters, response field mapping) → "Test lookup" → enable.
- Caller asks → agent calls `lookup_<name>` → gateway calls the system → mapped
  result returned → agent answers or offers a booking/message.

## Acceptance criteria *(required)*
- [ ] **I1** Credentials are encrypted at rest (AES-256-GCM, versioned key), never
  returned to the browser after saving, and never logged.
- [ ] **I2** Each enabled lookup appears to the agent as a tool with a validated input
  schema; disabled lookups are not declared.
- [ ] **I3** Requests time out at 4 s and return `TIMEOUT`; the agent offers a
  callback via `take_message`.
- [ ] **I4** Outbound requests only go to public HTTPS hosts (private/loopback/link-local
  ranges blocked after DNS resolution) to prevent SSRF.
- [ ] **I5** Only mapped response fields (max 2 KB) are passed to the model.
- [ ] **I6** Each lookup is recorded as a `CallEvent` (request params, status, latency;
  no credentials). Integration errors show on the integration's settings page.

## Permissions *(if applicable)*
- owner/admin: create, edit, test, enable/disable, delete integrations.
- staff: none.

## Dependencies, assumptions & open questions *(optional)*
- Depends on: agent tools (Part 4), settings UI (Part 6).
- Assumption: generic REST connector first; bespoke connectors per pilot.
- [ ] Open question: which systems do pilot businesses use (calendars, CRMs,
  dealer inventory)?

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
