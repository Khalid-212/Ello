"use client";

import { useActionState, useState } from "react";
import {
  updateBusinessProfileAction,
  type SettingsActionState,
} from "@/app/actions/settings";
import { WritingAssist } from "@/components/writing-assist";

const INITIAL: SettingsActionState = {};

export function BusinessProfileForm({
  disabled,
  timezones,
  business,
}: {
  disabled?: boolean;
  timezones: readonly string[];
  business: {
    name: string;
    timezone: string;
    phone: string;
    email: string | null;
    about: string | null;
    addressLine1: string;
    addressLine2: string | null;
    city: string;
    region: string | null;
    postalCode: string;
  };
}) {
  const [state, action, pending] = useActionState(
    updateBusinessProfileAction,
    INITIAL,
  );
  const [name, setName] = useState(business.name);
  const [about, setAbout] = useState(business.about ?? "");

  return (
    <form className="auth-form" action={action}>
      <label className="field">
        <span>Business name</span>
        <input
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          minLength={2}
          maxLength={80}
          required
          disabled={disabled}
        />
      </label>
      <label className="field">
        <span>Timezone</span>
        <select
          name="timezone"
          defaultValue={business.timezone}
          required
          disabled={disabled}
        >
          {timezones.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replace(/_/g, " ")}
            </option>
          ))}
        </select>
      </label>
      <div className="field-pair">
        <label className="field">
          <span>Phone</span>
          <input
            name="phone"
            defaultValue={business.phone}
            required
            disabled={disabled}
          />
        </label>
        <label className="field">
          <span>Email</span>
          <input
            name="email"
            type="email"
            defaultValue={business.email ?? ""}
            disabled={disabled}
          />
        </label>
      </div>
      <div className="field">
        <label className="field">
          <span>About</span>
          <textarea
            name="about"
            value={about}
            onChange={(event) => setAbout(event.target.value)}
            disabled={disabled}
          />
        </label>
        <WritingAssist
          field="business_about"
          value={about}
          name={name}
          disabled={disabled}
          onChange={setAbout}
        />
      </div>
      <label className="field">
        <span>Street</span>
        <input
          name="addressLine1"
          defaultValue={business.addressLine1}
          required
          disabled={disabled}
        />
      </label>
      <label className="field">
        <span>Address line 2</span>
        <input
          name="addressLine2"
          defaultValue={business.addressLine2 ?? ""}
          disabled={disabled}
        />
      </label>
      <div className="field-row">
        <label className="field">
          <span>City</span>
          <input
            name="city"
            defaultValue={business.city}
            required
            disabled={disabled}
          />
        </label>
        <label className="field">
          <span>State</span>
          <input
            name="region"
            defaultValue={business.region ?? ""}
            maxLength={2}
            disabled={disabled}
          />
        </label>
        <label className="field">
          <span>ZIP</span>
          <input
            name="postalCode"
            defaultValue={business.postalCode}
            required
            disabled={disabled}
          />
        </label>
      </div>
      {state.error ? <p className="form-error">{state.error}</p> : null}
      {state.saved ? <p className="form-saved">{state.saved}</p> : null}
      {disabled ? (
        <p className="dashboard-sub">Only an owner or admin can change these details.</p>
      ) : (
        <button className="answer" type="submit" disabled={pending}>
          {pending ? "Saving" : "Save business details"}
        </button>
      )}
    </form>
  );
}
