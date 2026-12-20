"use client";

import { useState, useTransition } from "react";

function formatUnit(value: number) {
  return value.toFixed(2);
}

export function TimingSettings({
  initialResponsiveness,
  initialInterruption,
  defaultResponsiveness,
  defaultInterruption,
  min = 0.5,
  max = 1,
  disabled = false,
}: {
  initialResponsiveness: number | null;
  initialInterruption: number | null;
  defaultResponsiveness: number;
  defaultInterruption: number;
  min?: number;
  max?: number;
  disabled?: boolean;
}) {
  const [responsiveness, setResponsiveness] = useState(
    initialResponsiveness ?? defaultResponsiveness,
  );
  const [interruption, setInterruption] = useState(
    initialInterruption ?? defaultInterruption,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      setError(null);
      setMessage(null);
      const res = await fetch("/api/retell/timing", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          responsiveness,
          interruptionSensitivity: interruption,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        responsiveness?: number;
        interruptionSensitivity?: number;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not save timing");
        return;
      }
      if (data.responsiveness != null) setResponsiveness(data.responsiveness);
      if (data.interruptionSensitivity != null) {
        setInterruption(data.interruptionSensitivity);
      }
      setMessage("Saved. New calls use these timings.");
    });
  }

  return (
    <div className="timing-settings">
      <label className="timing-field">
        <span className="timing-label">
          Responsiveness
          <em>{formatUnit(responsiveness)}</em>
        </span>
        <p className="timing-hint">
          Higher answers sooner after you finish speaking. Lower waits a beat
          longer.
        </p>
        <input
          type="range"
          min={min}
          max={max}
          step={0.01}
          value={responsiveness}
          disabled={disabled}
          onChange={(event) => setResponsiveness(Number(event.target.value))}
        />
      </label>

      <label className="timing-field">
        <span className="timing-label">
          Interruption sensitivity
          <em>{formatUnit(interruption)}</em>
        </span>
        <p className="timing-hint">
          Higher lets you barge in more easily. Lower finishes more of a
          sentence before yielding.
        </p>
        <input
          type="range"
          min={min}
          max={max}
          step={0.01}
          value={interruption}
          disabled={disabled}
          onChange={(event) => setInterruption(Number(event.target.value))}
        />
      </label>

      <div className="timing-actions">
        <button
          type="button"
          className="answer"
          disabled={pending || disabled}
          onClick={save}
        >
          {pending ? "Saving…" : "Save timings"}
        </button>
        <button
          type="button"
          className="ghost-link"
          disabled={pending || disabled}
          onClick={() => {
            setResponsiveness(defaultResponsiveness);
            setInterruption(defaultInterruption);
          }}
        >
          Reset defaults
        </button>
      </div>

      {error ? <p className="form-error">{error}</p> : null}
      {message ? <p className="form-ok">{message}</p> : null}
    </div>
  );
}
