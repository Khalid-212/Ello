"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { importContactsAction } from "@/app/actions/contacts";

export function ContactImportForm() {
  const [csv, setCsv] = useState(
    "phone,name,consent_outbound_voice,consent_at\n5125550142,Jane Doe,yes,2026-01-15\n",
  );
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      setError(null);
      setResult(null);
      const outcome = await importContactsAction(csv);
      if (outcome.error) {
        setError(outcome.error);
        return;
      }
      setResult(
        `Imported ${outcome.imported ?? 0}, updated ${outcome.updated ?? 0}, consents ${outcome.consentsGranted ?? 0}, skipped ${outcome.skipped ?? 0}.`,
      );
      router.refresh();
    });
  }

  return (
    <form className="contact-import" onSubmit={onSubmit}>
      <label className="timing-field">
        <span className="timing-label">Texta CSV</span>
        <p className="timing-hint">
          Columns: phone (required), name, consent_outbound_voice (yes/no),
          consent_at, external_id, tags.
        </p>
        <textarea
          value={csv}
          rows={8}
          spellCheck={false}
          onChange={(event) => setCsv(event.target.value)}
        />
      </label>
      <button type="submit" className="answer" disabled={pending || !csv.trim()}>
        {pending ? "Importing…" : "Import contacts"}
      </button>
      {error ? <p className="form-error">{error}</p> : null}
      {result ? <p className="form-ok">{result}</p> : null}
    </form>
  );
}
