# Feature — Tool calling (agent actions)

> Detailed spec (v1, 2026-12-09). Built in Part 4; integration tools added in Part 8.

## Expected behavior *(required)*
A server-side tool registry the agent calls mid-call. Each tool has a zod input
schema, runs in the voice gateway under the call's tenant context, returns
`{ ok: true, ... } | { ok: false, code, message }`, and is recorded on the call.
Businesses enable the tools they need.

v1 tools: `get_business_info`, `list_services`, `check_availability`,
`create_booking`, `find_my_bookings`, `reschedule_booking`, `cancel_booking`,
`take_message`, `end_call`. Integration tools come from Part 8.

## User flows *(required)*
- Agent emits tool call → gateway validates input → runs `core` function with
  `TenantContext{ actor: 'call', businessId, callId }` → result to agent →
  `CallEvent`s written.
- Admin enables/disables optional tools (booking changes, integrations) in settings.

## Acceptance criteria *(required)*
- [ ] **T1** No HTTP endpoint can execute tools; tools run only inside an active,
  token-verified gateway session (the demo's `/api/tools/execute` is removed).
- [ ] **T2** Every tool input is validated; invalid input returns `INVALID_INPUT` with
  field details and causes no side effects.
- [ ] **T3** Tools can only touch the call's business data (cross-tenant test).
- [ ] **T4** Every tool call and result is stored as `CallEvent`s, with secrets and
  credentials redacted.
- [ ] **T5** Each tool has a timeout (default 4 s) returning `TIMEOUT`.
- [ ] **T6** `take_message` creates a `FollowUp` (name, callback number, reason),
  sets outcome `MESSAGE_TAKEN` unless already `BOOKED`, and enqueues a staff
  notification.
- [ ] **T7** Outcome precedence is enforced: `BOOKED` > `MESSAGE_TAKEN` > `INFO` >
  `ABANDONED`/`FAILED`; later events never downgrade it.

## Validation *(if applicable)*
- Dates `YYYY-MM-DD`, times `HH:MM`, interpreted in the business timezone; phone →
  E.164.

## Error states *(if applicable)*
- Disabled tool requested → `TOOL_DISABLED` (and it is not declared to the model).

## Dependencies, assumptions & open questions *(optional)*
- Depends on: booking engine, gateway.
- Decided: live transfer and SMS tools deferred.

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
