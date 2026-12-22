"use client";

import { useState } from "react";

export function CopyPublicLine({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("error");
    }
  }

  return (
    <section className="panel line-share">
      <p className="page-eyebrow">Public link</p>
      <p className="hint">
        Anyone with this link can open the Line without signing in.
      </p>
      <p className="line-share-url">{url}</p>
      <button type="button" className="ghost-link" onClick={() => void copy()}>
        Copy link
      </button>
      {state === "copied" ? <p className="form-saved">Link copied.</p> : null}
      {state === "error" ? (
        <p className="error">
          Could not copy the link. Select it and copy it yourself.
        </p>
      ) : null}
    </section>
  );
}

export function PublicLineNotReady() {
  return (
    <section className="panel line-share">
      <p className="page-eyebrow">Public link</p>
      <p className="hint">
        The public link is not ready yet. Callers can use it after this
        business is live.
      </p>
    </section>
  );
}
