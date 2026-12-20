"use client";

import { useActionState } from "react";
import {
  saveBookingSettingsAction,
  type SettingsActionState,
} from "@/app/actions/settings";

const INITIAL: SettingsActionState = {};

export function BookingSettingsForm({
  disabled,
  settings,
}: {
  disabled?: boolean;
  settings: {
    slotIntervalMinutes: number;
    leadTimeMinutes: number;
    maxDaysAhead: number;
    concurrentCapacity: number;
  };
}) {
  const [state, action, pending] = useActionState(
    saveBookingSettingsAction,
    INITIAL,
  );

  return (
    <form className="auth-form" action={action}>
      <div className="field-pair">
        <label className="field">
          <span>Slot interval (minutes)</span>
          <select
            name="slotIntervalMinutes"
            defaultValue={settings.slotIntervalMinutes}
            disabled={disabled}
          >
            {[10, 15, 20, 30, 60].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Lead time (minutes)</span>
          <input
            name="leadTimeMinutes"
            type="number"
            min={0}
            defaultValue={settings.leadTimeMinutes}
            disabled={disabled}
          />
        </label>
      </div>
      <div className="field-pair">
        <label className="field">
          <span>Book up to (days ahead)</span>
          <input
            name="maxDaysAhead"
            type="number"
            min={1}
            max={365}
            defaultValue={settings.maxDaysAhead}
            disabled={disabled}
          />
        </label>
        <label className="field">
          <span>Concurrent capacity</span>
          <input
            name="concurrentCapacity"
            type="number"
            min={1}
            max={50}
            defaultValue={settings.concurrentCapacity}
            disabled={disabled}
          />
        </label>
      </div>
      {state.error ? <p className="form-error">{state.error}</p> : null}
      {state.saved ? <p className="form-saved">{state.saved}</p> : null}
      {disabled ? (
        <p className="dashboard-sub">Only an owner or admin can change booking settings.</p>
      ) : (
        <button className="answer" type="submit" disabled={pending}>
          {pending ? "Saving" : "Save booking settings"}
        </button>
      )}
    </form>
  );
}
