"use client";

import { useActionState } from "react";
import {
  saveAgentGuideAction,
  type SettingsActionState,
} from "@/app/actions/settings";

const INITIAL: SettingsActionState = {};

export function AgentGuideForm({
  disabled,
  greeting,
  disclosureEnabled,
  knowledge,
  disclosureLine,
}: {
  disabled?: boolean;
  greeting: string;
  disclosureEnabled: boolean;
  knowledge: string;
  disclosureLine: string;
}) {
  const [state, action, pending] = useActionState(saveAgentGuideAction, INITIAL);

  return (
    <form className="auth-form agent-guide" action={action}>
      <label className="field">
        <span>Greeting</span>
        <textarea
          name="greeting"
          defaultValue={greeting}
          minLength={8}
          maxLength={300}
          required
          disabled={disabled}
        />
      </label>
      <p className="dashboard-sub">
        The first line callers hear when the phone is answered.
      </p>
      <label className="check-line">
        <input
          type="checkbox"
          name="disclosureEnabled"
          defaultChecked={disclosureEnabled}
          disabled={disabled}
        />
        Tell callers this line uses an AI assistant
      </label>
      <p className="dashboard-sub">
        When this is on, the opening adds: {disclosureLine}
      </p>
      <label className="field">
        <span>General guide</span>
        <textarea
          name="knowledge"
          defaultValue={knowledge}
          maxLength={20000}
          disabled={disabled}
        />
      </label>
      <p className="dashboard-sub">
        Extra facts the agent can use on calls, such as parking, policies, or
        what you do not offer.
      </p>
      {state.error ? <p className="form-error">{state.error}</p> : null}
      {state.saved ? <p className="form-saved">{state.saved}</p> : null}
      {disabled ? (
        <p className="dashboard-sub">
          Only an owner or admin can change the greeting and guide.
        </p>
      ) : (
        <button className="answer" type="submit" disabled={pending}>
          {pending ? "Saving" : "Save greeting and guide"}
        </button>
      )}
    </form>
  );
}
