# Feature — Integrations with business systems

> STUB (from `PRD.md` v0.1). Nothing exists today.

## Expected behavior *(required)*
The agent can query and act on a business's own systems during a call — e.g. check a
dealership's inventory ("2025 Toyota Camry in stock?") — and answer only from the
returned data.

## User flows *(required)*
- Admin connects a system (credentials / API key / OAuth) → maps it to agent
  capabilities → tests a lookup → enables it.
- Caller asks → agent calls the integration tool → answers or offers follow-up.

## Acceptance criteria *(required)*
- [ ] Integration credentials are stored encrypted and scoped to one business.
- [ ] Integration timeouts/errors produce a graceful spoken fallback.
- [ ] Lookups are logged on the call record.

## Dependencies, assumptions & open questions *(optional)*
- Depends on: agent tools.
- Assumption: v1 offers a generic REST/webhook connector plus bespoke connectors for
  pilot customers.
- [ ] Open question: which inventory/CRM/calendar systems do pilot businesses use?

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
