"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import {
  createBusinessAction,
  type ActionState,
} from "@/app/actions/business";
import { WritingAssist } from "@/components/writing-assist";

const INITIAL: ActionState = {};

export function CreateBusinessForm({
  defaultTimezone,
  emailVerified,
  timezones,
}: {
  defaultTimezone: string;
  emailVerified: boolean;
  timezones: readonly string[];
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(createBusinessAction, INITIAL);
  const timezone = timezones.includes(defaultTimezone)
    ? defaultTimezone
    : "America/Chicago";
  const leaving = state.redirectTo === "/onboarding";
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");

  useEffect(() => {
    if (!leaving) return;
    router.replace("/onboarding");
    router.refresh();
  }, [leaving, router]);

  return (
    <form className="auth-form" action={action}>
      {!emailVerified ? (
        <p className="form-error">
          Verify your email before creating a business. Check your inbox, then
          refresh this page.
        </p>
      ) : null}
      <label className="field">
        <span>Business name</span>
        <input
          id="name"
          name="name"
          minLength={2}
          maxLength={80}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className="field">
        <span>Timezone</span>
        <select id="timezone" name="timezone" defaultValue={timezone} required>
          {timezones.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replace(/_/g, " ")}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Phone</span>
        <input
          id="phone"
          name="phone"
          inputMode="tel"
          autoComplete="tel"
          placeholder="(512) 555-0100"
          required
        />
      </label>
      <div className="field">
        <label className="field">
          <span>About</span>
          <textarea
            id="about"
            name="about"
            value={about}
            onChange={(event) => setAbout(event.target.value)}
          />
        </label>
        <WritingAssist
          field="business_about"
          value={about}
          name={name}
          onChange={setAbout}
        />
      </div>
      <label className="field">
        <span>Street</span>
        <input id="addressLine1" name="addressLine1" required />
      </label>
      <div className="field-row">
        <label className="field">
          <span>City</span>
          <input id="city" name="city" required />
        </label>
        <label className="field">
          <span>State</span>
          <input id="region" name="region" maxLength={2} placeholder="TX" />
        </label>
        <label className="field">
          <span>ZIP</span>
          <input id="postalCode" name="postalCode" required />
        </label>
      </div>
      {state.error ? <p className="form-error">{state.error}</p> : null}
      <button
        className="answer"
        type="submit"
        disabled={pending || leaving || !emailVerified}
      >
        {pending || leaving ? "Creating" : "Continue"}
      </button>
    </form>
  );
}
