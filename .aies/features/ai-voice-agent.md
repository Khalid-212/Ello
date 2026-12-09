# Feature — AI voice agent

> STUB (from `PRD.md` v0.1). Today: Gemini Live, browser-only, one hard-coded
> dealership prompt (`src/lib/receptionist-prompt.ts`).

## Expected behavior *(required)*
A real-time conversational agent answers each call as the business, using that
business's persona, language, greeting and knowledge, and only states facts from
business data or tool results. The underlying AI provider can be changed without
changing business configuration.

## User flows *(required)*
- Call answered → greeting (with AI disclosure if required) → conversation with tool
  use → confirmation of any action → goodbye and call end.
- Business edits persona/knowledge → next call uses the new configuration.

## Acceptance criteria *(required)*
- [ ] Agent prompt and tools are generated from the business's configuration, not
  hard-coded.
- [ ] Never claims an action succeeded unless the tool returned success.
- [ ] Works over phone audio as well as the browser.
- [ ] Graceful fallback on provider error or timeout (no dead air).
- [ ] Provider is behind an interface; at least one alternative can be evaluated.

## Dependencies, assumptions & open questions *(optional)*
- Depends on: telephony, agent tools.
- Assumption: English only at US launch (Spanish is the likely second language).
- [ ] Open question: provider evaluation criteria (latency, cost/min, language quality).

## Related documents
`PRD.md` · `IMPLEMENTATION_PLAN.md` · `SECURITY_CHECKLIST.md` · `TESTING_PLAN.md`
