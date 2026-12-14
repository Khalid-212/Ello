"use client";

import { useEffect, useState, useTransition } from "react";

type Voice = {
  voice_id: string;
  voice_name: string;
  gender: string;
  provider: string;
  accent?: string;
  preview_audio_url?: string;
};

export function VoicePicker({ disabled }: { disabled?: boolean }) {
  const [voices, setVoices] = useState<Voice[]>([]);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/retell/voices");
        const data = (await res.json()) as {
          voices?: Voice[];
          selectedVoiceId?: string;
          error?: string;
        };
        if (!res.ok) throw new Error(data.error ?? "Could not load voices");
        if (cancelled) return;
        setVoices(data.voices ?? []);
        setSelected(data.selectedVoiceId ?? "");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load voices");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function onChange(voiceId: string) {
    setSelected(voiceId);
    startTransition(async () => {
      setError(null);
      const res = await fetch("/api/retell/voices", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ voiceId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save voice");
      }
    });
  }

  if (error && voices.length === 0) {
    return <p className="hint">{error}</p>;
  }

  return (
    <label className="voice-picker">
      <span>Voice</span>
      <select
        value={selected}
        disabled={disabled || pending || voices.length === 0}
        onChange={(event) => onChange(event.target.value)}
      >
        {voices.length === 0 ? <option value="">Loading…</option> : null}
        {voices.map((voice) => (
          <option key={voice.voice_id} value={voice.voice_id}>
            {voice.voice_name}
            {voice.gender ? ` · ${voice.gender}` : ""}
            {voice.accent ? ` · ${voice.accent}` : ""}
          </option>
        ))}
      </select>
      {error ? <span className="error">{error}</span> : null}
    </label>
  );
}
