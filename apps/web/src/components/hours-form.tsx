"use client";

import { useActionState } from "react";
import {
  saveOpeningHoursAction,
  type SettingsActionState,
} from "@/app/actions/settings";

const INITIAL: SettingsActionState = {};
const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function HoursForm({
  disabled,
  hours,
}: {
  disabled?: boolean;
  hours: Array<{
    dayOfWeek: number;
    openTime: string | null;
    closeTime: string | null;
    closed: boolean;
  }>;
}) {
  const [state, action, pending] = useActionState(saveOpeningHoursAction, INITIAL);
  const byDay = new Map(hours.map((day) => [day.dayOfWeek, day]));

  return (
    <form className="auth-form" action={action}>
      <div className="hours-editor">
        {DAYS.map((label, dayOfWeek) => {
          const day = byDay.get(dayOfWeek);
          const closed = day?.closed ?? true;
          return (
            <div className="hours-row" key={label}>
              <strong>{label}</strong>
              <label className="check-line">
                <input
                  type="checkbox"
                  name={`closed-${dayOfWeek}`}
                  defaultChecked={closed}
                  disabled={disabled}
                />
                Closed
              </label>
              <label className="field compact">
                <span>Opens</span>
                <input
                  type="time"
                  name={`open-${dayOfWeek}`}
                  defaultValue={day?.openTime ?? "09:00"}
                  disabled={disabled}
                />
              </label>
              <label className="field compact">
                <span>Closes</span>
                <input
                  type="time"
                  name={`close-${dayOfWeek}`}
                  defaultValue={day?.closeTime ?? "17:00"}
                  disabled={disabled}
                />
              </label>
            </div>
          );
        })}
      </div>
      {state.error ? <p className="form-error">{state.error}</p> : null}
      {state.saved ? <p className="form-saved">{state.saved}</p> : null}
      {disabled ? (
        <p className="dashboard-sub">Only an owner or admin can change hours.</p>
      ) : (
        <button className="answer" type="submit" disabled={pending}>
          {pending ? "Saving" : "Save opening hours"}
        </button>
      )}
    </form>
  );
}
