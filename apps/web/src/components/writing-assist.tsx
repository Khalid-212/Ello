"use client";

import { useState } from "react";
import type { WritingField } from "@ello/core";

export function WritingAssist({
  field,
  value,
  name,
  disabled,
  onChange,
}: {
  field: WritingField;
  value: string;
  name?: string;
  disabled?: boolean;
  onChange: (next: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasText = value.trim().length > 0;

  if (disabled) return null;

  async function assist() {
    setError(null);
    setPending(true);
    try {
      const response = await fetch("/api/writing/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          field,
          text: value,
          name: name ?? "",
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        text?: string;
        error?: string;
      };
      if (!response.ok || !payload.text) {
        setError(payload.error || "AI could not write that just now.");
        return;
      }
      onChange(payload.text);
    } catch {
      setError("AI could not write that just now.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="writing-assist">
      <button
        className="ghost-link"
        type="button"
        onClick={assist}
        disabled={pending}
      >
        {pending ? "Writing" : hasText ? "Fix with AI" : "Draft with AI"}
      </button>
      {error ? <p className="form-error">{error}</p> : null}
    </div>
  );
}
