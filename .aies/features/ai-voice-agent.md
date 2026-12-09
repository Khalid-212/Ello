# Feature — AI voice agent

> Detailed spec (v1, 2026-12-09). Gateway + config-driven agent in Part 4, phone audio
> in Part 5, persona UI in Part 6, second provider in Part 9. Provider:
> `ADR-0004-realtime-ai-provider.md`; runtime: `ADR-0002-voice-runtime.md`.

## Expected behavior *(required)*
A server-side realtime agent answers each call as the business, using that
business's persona, greeting, knowledge, services and booking fields. It speaks only
facts from business data or tool results, never confirms an action that didn't
succeed, and handles interruptions and failures gracefully. The AI provider can be
changed per business without changing anything else.

## User flows *(required)*
- Call connects → greeting with AI disclosure → conversation with tools → confirm
  any action → goodbye → `end_call`.
- Caller interrupts → agent stops speaking and listens.
- AI/provider failure → fallback line → message taken → call ends cleanly.
- Admin edits persona/knowledge → new `AgentConfig` version → used by next call.

## Acceptance criteria *(required)*
- [ ] **V1** The system prompt and tool declarations are generated from
  `AgentConfig` + business data; no business-specific text in code. Snapshot tests
  per config.
- [ ] **V2** The agent never states a booking/message is done unless the tool returned
  `ok: true` (scripted tests with a fake provider; prompt rule retained).
- [ ] **V3** Works for browser test calls (Part 4) and phone calls (Part 5), with
  correct audio transcoding for each.
- [ ] **V4** Caller barge-in stops agent playback within 300 ms of detected speech.
- [ ] **V5** If no AI audio arrives within 5 s after the caller stops speaking, or the
  provider disconnects, the caller hears a fallback line, a `FollowUp` is created, and
  the call ends with outcome `FAILED` (or `MESSAGE_TAKEN` if captured).
- [ ] **V6** Each call records its `AgentConfig` version, provider and model; every
  transcript line and tool call is stored as a `CallEvent`.
- [ ] **V7** A second provider (OpenAI Realtime) passes the same scripted scenarios,
  selectable per business by the platform operator.
- [ ] **V8** Median response latency (caller stops → first agent audio) ≤ 1.0 s on
  phone calls, measured over 20 test calls (target; reported, not a hard gate before
  Part 9).

## Validation *(if applicable)*
- Greeting ≤ 300 chars; knowledge ≤ 20k chars (v1); greeting must include the AI
  disclosure unless the owner explicitly removes it (audit-logged).

## Error states *(if applicable)*
- Provider quota/auth error → operator alert + fallback per V5.
- Tool timeout (4 s) → agent apologises and offers to take a message.

## Dependencies, assumptions & open questions *(optional)*
- Depends on: agent tools, booking engine, gateway.
- Assumption: English only at US launch (Spanish likely next).
- Assumption: voices limited to the provider's prebuilt voices in v1.

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
