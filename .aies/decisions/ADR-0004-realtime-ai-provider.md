# ADR-0004: Provider-agnostic realtime AI, Gemini Live first

- **Status:** accepted (PRD requires a swappable provider; Gemini Live is in use today)
- **Date:** 2026-12-09

## Context
The MVP uses Gemini Live at near-zero cost. The owner wants to keep it while testing,
but be able to move to OpenAI Realtime or others for quality, latency or cost.

## Decision
Define a `RealtimeVoiceProvider` interface in `packages/voice-providers` (session
connect with prompt/tools/voice, audio in/out, tool call/result, transcripts,
interruption, usage). Implement Gemini Live first and OpenAI Realtime second. Each
`AgentConfig` records the provider + model, and each `Call` records what it used.

## Alternatives considered
- Hard-code Gemini — rejected: violates the PRD requirement and locks pricing risk.
- Use a multi-provider SDK/framework — rejected for v1: adds a dependency for a thin
  interface we can own.

## Consequences
- **Positive:** A/B evaluation per business; resilience against model changes.
- **Negative / tradeoffs:** lowest-common-denominator interface; provider-specific
  features need optional capabilities.
- **Follow-ups:** before real caller data, move Gemini usage to terms suitable for
  customer PII (paid tier / Vertex AI) — launch gate in Part 10.
