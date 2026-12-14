import type { CallOutcomeName } from "./calls";

const OUTCOME_RANK: Record<CallOutcomeName, number> = {
  IN_PROGRESS: 0,
  ABANDONED: 1,
  FAILED: 1,
  INFO: 2,
  MESSAGE_TAKEN: 3,
  BOOKED: 4,
};

export function pickCallOutcome(
  current: CallOutcomeName | string,
  next: CallOutcomeName,
): CallOutcomeName {
  const currentRank =
    OUTCOME_RANK[current as CallOutcomeName] ?? OUTCOME_RANK.IN_PROGRESS;
  const nextRank = OUTCOME_RANK[next];
  if (nextRank >= currentRank) return next;
  return (current as CallOutcomeName) in OUTCOME_RANK
    ? (current as CallOutcomeName)
    : next;
}

export function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (!value || typeof value !== "object") return value;

  const out: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    out[key] = isSensitiveKey(key) ? "[redacted]" : redactSecrets(nested);
  }
  return out;
}

function isSensitiveKey(key: string) {
  return /password|secret|token|authorization|api[_-]?key|credential|cookie/i.test(
    key,
  );
}
