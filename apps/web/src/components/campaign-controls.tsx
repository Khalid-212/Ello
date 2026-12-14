"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  prepareCampaignAction,
  startCampaignAction,
} from "@/app/actions/campaigns";

export function CampaignControls({
  campaignId,
  liveDialsEnabled,
}: {
  campaignId: string;
  liveDialsEnabled: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function run(action: (id: string) => Promise<{ error?: string; message?: string }>) {
    startTransition(async () => {
      setError(null);
      setMessage(null);
      const result = await action(campaignId);
      if (result.error) setError(result.error);
      else setMessage(result.message ?? "Updated.");
      router.refresh();
    });
  }

  return (
      <div>
        <div className="timing-actions">
          <button
            className="ghost-link"
            type="button"
            disabled={pending}
            onClick={() => run(prepareCampaignAction)}
          >
            {pending ? "Working…" : "Check who can be called"}
          </button>
          <button
            className="answer"
            type="button"
            disabled={pending}
            onClick={() => run(startCampaignAction)}
          >
            Start calling
          </button>
          <a className="ghost-link" href={`/api/campaigns/${campaignId}/export`}>
            Export outcomes
          </a>
        </div>
        {!liveDialsEnabled ? (
          <p className="timing-hint">
            Live calling is off. Start calling checks the list and places no calls
            until outbound dials are approved.
          </p>
        ) : null}
        {error ? <p className="form-error">{error}</p> : null}
        {message ? <p className="form-ok">{message}</p> : null}
      </div>
  );
}
