# ADR-0002: Own voice gateway on telephony media streams

- **Status:** superseded by ADR-0009 for production calls (2026-12-11). The
  gateway stays in the repo as a later cost-down option.
- **Date:** 2026-12-09

## Context
Calls must reach a realtime AI that uses each business's configuration and our tools,
with a sub-second response target, low per-minute cost, swappable AI providers, and
full call records. Options range from building the media bridge ourselves to using a
platform that bundles telephony + speech + orchestration.

## Decision
Build a Node voice gateway (`apps/voice`). The telephony provider streams call audio
over a bidirectional WebSocket. The gateway bridges it to a realtime speech-to-speech
model through our provider adapter, and runs tools in-process against our database.

## Alternatives considered
- **Managed voice-agent platform (Vapi, Retell, similar)** — fastest to first call and
  handles turn-taking/interruptions. Rejected as the default because it adds a
  per-minute platform fee on top of AI + telephony, tools become external webhooks
  (another public attack surface), call data lives in a third party, and switching
  later means rebuilding. *Viable fallback if Part 5's spike shows the gateway is too
  hard to make reliable.*
- **LiveKit Agents (cloud or self-hosted) + SIP** — strong media handling and
  open source, but adds a WebRTC SFU and SIP trunking to operate. More infrastructure
  than v1 needs; reconsider for live transfer or multi-party calls.
- **Cascaded pipeline (STT → LLM → TTS) in our gateway** — more control and voice
  choice, but more latency engineering. Kept possible behind the same provider
  interface.

## Consequences
- **Positive:** lowest marginal cost per minute; full control over prompts, tools,
  fallback and data; provider-swappable; tools never exposed publicly.
- **Negative / tradeoffs:** we own audio transcoding, barge-in/interruption handling,
  latency tuning and gateway uptime.
- **Follow-ups:** spike on a real number early (Part 5); measure latency and
  interruption behaviour before building onboarding on top.
