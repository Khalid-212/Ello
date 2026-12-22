"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createCampaignAction } from "@/app/actions/campaigns";
import { WritingAssist } from "@/components/writing-assist";

export function CampaignForm({
  numbers,
}: {
  numbers: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [consentOnly, setConsentOnly] = useState(true);
  const [name, setName] = useState("");
  const [offerText, setOfferText] = useState("");
  const [script, setScript] = useState("");

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      setError(null);
      const result = await createCampaignAction({
        name: String(form.get("name") ?? ""),
        offerText: String(form.get("offerText") ?? ""),
        script: String(form.get("script") ?? ""),
        fromNumberId: String(form.get("fromNumberId") ?? ""),
        tag: String(form.get("tag") ?? ""),
        consentOnly,
        windowStartHour: Number(form.get("windowStartHour") ?? 8),
        windowEndHour: Number(form.get("windowEndHour") ?? 21),
        maxAttempts: Number(form.get("maxAttempts") ?? 1),
        concurrency: Number(form.get("concurrency") ?? 1),
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.campaignId) router.push(`/dashboard/campaigns/${result.campaignId}`);
    });
  }

  return (
    <form className="invite-form" onSubmit={onSubmit}>
      <label className="field">
        <span>Name</span>
        <input
          name="name"
          required
          maxLength={120}
          placeholder="Spring kids' cut"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <div className="field">
        <label className="field">
          <span>Offer</span>
          <textarea
            name="offerText"
            required
            rows={3}
            maxLength={2000}
            placeholder="20% off a first haircut this month."
            value={offerText}
            onChange={(event) => setOfferText(event.target.value)}
          />
        </label>
        <WritingAssist
          field="campaign_offer"
          value={offerText}
          name={name}
          onChange={setOfferText}
        />
      </div>
      <div className="field">
        <label className="field">
          <span>Script</span>
          <textarea
            name="script"
            rows={4}
            maxLength={4000}
            placeholder="Say who you are, the offer, and that they can ask not to be called."
            value={script}
            onChange={(event) => setScript(event.target.value)}
          />
        </label>
        <WritingAssist
          field="campaign_script"
          value={script}
          name={name || offerText}
          onChange={setScript}
        />
      </div>
      <div className="field-pair">
        <label className="field">
          <span>From number</span>
          <select name="fromNumberId" defaultValue={numbers[0]?.id ?? ""}>
            {numbers.length === 0 ? (
              <option value="">No line assigned yet</option>
            ) : (
              numbers.map((number) => (
                <option key={number.id} value={number.id}>
                  {number.label}
                </option>
              ))
            )}
          </select>
        </label>
        <label className="field">
          <span>Tag</span>
          <input name="tag" maxLength={40} placeholder="Optional, e.g. vip" />
        </label>
      </div>
      <label className="check-line">
        <input
          type="checkbox"
          checked={consentOnly}
          onChange={(event) => setConsentOnly(event.target.checked)}
        />
        Only contacts with voice consent
      </label>
      <div className="field-pair">
        <label className="field">
          <span>Earliest hour</span>
          <input
            name="windowStartHour"
            type="number"
            min={8}
            max={20}
            defaultValue={8}
            required
          />
        </label>
        <label className="field">
          <span>Latest hour</span>
          <input
            name="windowEndHour"
            type="number"
            min={9}
            max={21}
            defaultValue={21}
            required
          />
        </label>
        <label className="field">
          <span>Retries</span>
          <input name="maxAttempts" type="number" min={1} max={3} defaultValue={1} required />
        </label>
        <label className="field">
          <span>At once</span>
          <input name="concurrency" type="number" min={1} max={5} defaultValue={1} required />
        </label>
      </div>
      <p className="timing-hint">
        Calls stay inside 8am–9pm in the business timezone. A narrower window is
        kept. Live dialing stays off until you approve it.
      </p>
      <button className="answer" type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create campaign"}
      </button>
      {error ? <p className="form-error">{error}</p> : null}
    </form>
  );
}
