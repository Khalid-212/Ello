# Feature — Tool calling (agent actions)

> STUB (from `PRD.md` v0.1). Today: six fixed tools in `src/lib/agent-tools.ts`.

## Expected behavior *(required)*
A server-side framework of actions the agent can invoke mid-call (get business info,
check availability, book, take a message, transfer, end call, integration lookups).
Each business enables the tools it needs; every tool execution is authorised to the
call's business and logged.

## User flows *(required)*
- Agent decides to act → tool executes server-side for the call's business → result
  returned → agent speaks the result.
- Business enables/disables tools in settings.

## Acceptance criteria *(required)*
- [ ] Tool execution is only possible within an active, authenticated call session for
  that business (no open public endpoint).
- [ ] Tool inputs are validated server-side.
- [ ] Every tool call and result is stored on the call record.
- [ ] Tool results use a consistent success/error shape.

## Dependencies, assumptions & open questions *(optional)*
- Depends on: AI voice agent, booking system, integrations.
- Decided v1 actions: business info, services, availability, book, reschedule/cancel
  *(assumed)*, take message + notify staff, end call. Live transfer and SMS deferred.

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
