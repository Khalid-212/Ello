"use client";

import { useActionState } from "react";
import {
  setMenuEnabledAction,
  type SettingsActionState,
} from "@/app/actions/settings";

const INITIAL: SettingsActionState = {};

export function MenuSettingsForm({
  disabled,
  menuEnabled,
}: {
  disabled?: boolean;
  menuEnabled: boolean;
}) {
  const [state, action, pending] = useActionState(setMenuEnabledAction, INITIAL);

  return (
    <form className="auth-form" action={action}>
      <label className="check-line">
        <input
          type="checkbox"
          name="menuEnabled"
          defaultChecked={menuEnabled}
          disabled={disabled}
        />
        This business has a menu
      </label>
      <p className="dashboard-sub">
        Menu items are information only. Callers can ask about them, and they
        cannot be booked.
      </p>
      {state.error ? <p className="form-error">{state.error}</p> : null}
      {state.saved ? <p className="form-saved">{state.saved}</p> : null}
      {disabled ? (
        <p className="dashboard-sub">Only an owner or admin can change the menu.</p>
      ) : (
        <button className="answer" type="submit" disabled={pending}>
          {pending ? "Saving" : "Save menu setting"}
        </button>
      )}
    </form>
  );
}
