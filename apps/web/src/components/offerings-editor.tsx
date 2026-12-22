"use client";

import { useActionState, useState } from "react";
import {
  saveOfferingAction,
  setOfferingActiveAction,
  type SettingsActionState,
} from "@/app/actions/settings";
import { WritingAssist } from "@/components/writing-assist";

const INITIAL: SettingsActionState = {};

type Offering = {
  id: string;
  name: string;
  description: string;
  kind: string;
  priceKind: string;
  priceCents: number | null;
  durationMinutes: number | null;
  active: boolean;
};

function dollars(cents: number | null) {
  if (cents == null) return "";
  return (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
}

function OfferingFields({
  offering,
  disabled,
  lockedKind,
}: {
  offering?: Offering;
  disabled?: boolean;
  lockedKind?: "BOOKABLE" | "INFO";
}) {
  const [kind, setKind] = useState(offering?.kind ?? lockedKind ?? "BOOKABLE");
  const [priceKind, setPriceKind] = useState(offering?.priceKind ?? "FROM");
  const [name, setName] = useState(offering?.name ?? "");
  const [description, setDescription] = useState(offering?.description ?? "");

  return (
    <>
      {offering ? <input type="hidden" name="id" value={offering.id} /> : null}
      <label className="field">
        <span>Name</span>
        <input
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          disabled={disabled}
        />
      </label>
      <div className="field">
        <label className="field">
          <span>Description</span>
          <textarea
            name="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            required
            disabled={disabled}
          />
        </label>
        <WritingAssist
          field="offering_description"
          value={description}
          name={name}
          disabled={disabled}
          onChange={setDescription}
        />
      </div>
      <div className="field-pair">
        {lockedKind ? (
          <input type="hidden" name="kind" value={lockedKind} />
        ) : (
          <label className="field">
            <span>Type</span>
            <select
              name="kind"
              value={kind}
              onChange={(event) => setKind(event.target.value)}
              disabled={disabled}
            >
              <option value="BOOKABLE">Bookable appointment or visit</option>
              <option value="INFO">Information only</option>
            </select>
          </label>
        )}
        <label className="field">
          <span>Price</span>
          <select
            name="priceKind"
            value={priceKind}
            onChange={(event) => setPriceKind(event.target.value)}
            disabled={disabled}
          >
            <option value="FIXED">Fixed price</option>
            <option value="FROM">Starting price</option>
            <option value="AFTER_INSPECTION">Price after inspection</option>
          </select>
        </label>
      </div>
      <div className="field-pair">
        {priceKind === "AFTER_INSPECTION" ? (
          <p className="dashboard-sub">The agent will say the price is set after inspection.</p>
        ) : (
          <label className="field">
            <span>{priceKind === "FROM" ? "Starting price (USD)" : "Price (USD)"}</span>
            <input
              name="priceDollars"
              inputMode="decimal"
              defaultValue={dollars(offering?.priceCents ?? null)}
              required
              disabled={disabled}
            />
          </label>
        )}
        {kind === "BOOKABLE" ? (
          <label className="field">
            <span>Duration (minutes)</span>
            <input
              name="durationMinutes"
              type="number"
              min={5}
              max={480}
              defaultValue={offering?.durationMinutes ?? 30}
              required
              disabled={disabled}
            />
          </label>
        ) : null}
      </div>
    </>
  );
}

export function OfferingsEditor({
  disabled,
  offerings,
  variant = "all",
}: {
  disabled?: boolean;
  offerings: Offering[];
  variant?: "all" | "bookable" | "menu";
}) {
  const [createState, createAction, creating] = useActionState(
    saveOfferingAction,
    INITIAL,
  );
  const lockedKind =
    variant === "menu" ? "INFO" : variant === "bookable" ? "BOOKABLE" : undefined;
  const emptyCopy =
    variant === "menu"
      ? "No menu items yet. Add a dish, drink, or other item callers can ask about."
      : variant === "bookable"
        ? "No bookable offerings yet. Add a service or visit callers can book."
        : "No offerings yet. Add a bookable service, a visit, or an information-only item such as a menu dish.";
  const addHeading = variant === "menu" ? "Add a menu item" : "Add an offering";
  const addLabel = variant === "menu" ? "Add menu item" : "Add offering";
  const saveLabel = variant === "menu" ? "Save menu item" : "Save offering";

  return (
    <div className="stack">
      {offerings.length === 0 ? (
        <p className="dashboard-sub">{emptyCopy}</p>
      ) : (
        <ul className="offering-list">
          {offerings.map((offering) => (
            <li key={offering.id}>
              <OfferingEditForm
                offering={offering}
                disabled={disabled}
                lockedKind={lockedKind}
                saveLabel={saveLabel}
              />
            </li>
          ))}
        </ul>
      )}

      {disabled ? null : (
        <form className="auth-form" action={createAction}>
          <h3>{addHeading}</h3>
          <OfferingFields lockedKind={lockedKind} />
          {createState.error ? <p className="form-error">{createState.error}</p> : null}
          {createState.saved ? <p className="form-saved">{createState.saved}</p> : null}
          <button className="answer" type="submit" disabled={creating}>
            {creating ? "Saving" : addLabel}
          </button>
        </form>
      )}
    </div>
  );
}

function OfferingEditForm({
  offering,
  disabled,
  lockedKind,
  saveLabel,
}: {
  offering: Offering;
  disabled?: boolean;
  lockedKind?: "BOOKABLE" | "INFO";
  saveLabel: string;
}) {
  const [state, action, pending] = useActionState(saveOfferingAction, INITIAL);

  return (
    <div className="offering-card">
      <form className="auth-form" action={action}>
        <OfferingFields
          offering={offering}
          disabled={disabled}
          lockedKind={lockedKind}
        />
        {state.error ? <p className="form-error">{state.error}</p> : null}
        {state.saved ? <p className="form-saved">{state.saved}</p> : null}
        {disabled ? null : (
          <button className="ghost-link" type="submit" disabled={pending}>
            {pending ? "Saving" : saveLabel}
          </button>
        )}
      </form>
      {disabled ? null : (
        <form action={setOfferingActiveAction}>
          <input type="hidden" name="id" value={offering.id} />
          <input
            type="hidden"
            name="active"
            value={offering.active ? "false" : "true"}
          />
          <button className="btn-tiny" type="submit">
            {offering.active ? "Hide from callers" : "Show to callers"}
          </button>
        </form>
      )}
    </div>
  );
}
