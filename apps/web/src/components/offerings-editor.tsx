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

function priceLabel(offering: Offering) {
  if (offering.priceKind === "AFTER_INSPECTION") return "After inspection";
  const amount = dollars(offering.priceCents);
  if (!amount) return "No price";
  return offering.priceKind === "FROM" ? `From $${amount}` : `$${amount}`;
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
  const [priceDollars, setPriceDollars] = useState(
    dollars(offering?.priceCents ?? null),
  );
  const [durationMinutes, setDurationMinutes] = useState(
    String(offering?.durationMinutes ?? 30),
  );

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
      <div className={lockedKind ? undefined : "field-pair"}>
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
      <div
        className={
          kind === "BOOKABLE" && priceKind !== "AFTER_INSPECTION"
            ? "field-pair"
            : undefined
        }
      >
        {priceKind === "AFTER_INSPECTION" ? (
          <p className="dashboard-sub">The agent will say the price is set after inspection.</p>
        ) : (
          <label className="field">
            <span>{priceKind === "FROM" ? "Starting price (USD)" : "Price (USD)"}</span>
            <input
              name="priceDollars"
              inputMode="decimal"
              value={priceDollars}
              onChange={(event) => setPriceDollars(event.target.value)}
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
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(event.target.value)}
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
  collapseAdd = false,
}: {
  disabled?: boolean;
  offerings: Offering[];
  variant?: "all" | "bookable" | "menu";
  collapseAdd?: boolean;
}) {
  const [addFormKey, setAddFormKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(!collapseAdd || offerings.length === 0);
  const [createState, createAction, creating] = useActionState(
    async (prev: SettingsActionState, formData: FormData) => {
      const result = await saveOfferingAction(prev, formData);
      if (result.saved) {
        setAddFormKey((key) => key + 1);
        setEditingId(null);
        if (collapseAdd) setAdding(false);
      }
      return result;
    },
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
              <OfferingCard
                offering={offering}
                disabled={disabled}
                lockedKind={lockedKind}
                saveLabel={saveLabel}
                editing={editingId === offering.id}
                onEdit={() => setEditingId(offering.id)}
                onClose={() => setEditingId(null)}
              />
            </li>
          ))}
        </ul>
      )}

      {disabled ? null : adding ? (
        <form
          key={addFormKey}
          className="auth-form offering-add"
          action={createAction}
          autoComplete="off"
        >
          <h3>{addHeading}</h3>
          <OfferingFields lockedKind={lockedKind} />
          {createState.error ? <p className="form-error">{createState.error}</p> : null}
          {createState.saved ? <p className="form-saved">{createState.saved}</p> : null}
          <button className="answer" type="submit" disabled={creating}>
            {creating ? "Saving" : addLabel}
          </button>
          {collapseAdd && offerings.length > 0 ? (
            <button
              className="ghost-link"
              type="button"
              onClick={() => setAdding(false)}
            >
              Cancel
            </button>
          ) : null}
        </form>
      ) : (
        <button
          className="ghost-link offering-add-toggle"
          type="button"
          onClick={() => setAdding(true)}
        >
          {addLabel}
        </button>
      )}
    </div>
  );
}

function OfferingCard({
  offering,
  disabled,
  lockedKind,
  saveLabel,
  editing,
  onEdit,
  onClose,
}: {
  offering: Offering;
  disabled?: boolean;
  lockedKind?: "BOOKABLE" | "INFO";
  saveLabel: string;
  editing: boolean;
  onEdit: () => void;
  onClose: () => void;
}) {
  if (editing && !disabled) {
    return (
      <OfferingEditForm
        offering={offering}
        lockedKind={lockedKind}
        saveLabel={saveLabel}
        onClose={onClose}
      />
    );
  }

  const meta = [
    offering.kind === "INFO" ? "Information only" : "Bookable",
    priceLabel(offering),
    offering.kind === "BOOKABLE" && offering.durationMinutes != null
      ? `${offering.durationMinutes} min`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="offering-card" data-active={offering.active ? "true" : "false"}>
      <div className="offering-row">
        <div className="offering-row-copy">
          <div className="offering-row-title">
            <strong>{offering.name}</strong>
            {offering.active ? null : <span className="tag tag-info">Hidden</span>}
          </div>
          <p className="offering-copy">{offering.description}</p>
          <span className="offering-meta">{meta}</span>
        </div>
        {disabled ? null : (
          <div className="offering-row-actions">
            <button
              className="ghost-link"
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${offering.name}`}
            >
              Edit
            </button>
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
          </div>
        )}
      </div>
    </div>
  );
}

function OfferingEditForm({
  offering,
  lockedKind,
  saveLabel,
  onClose,
}: {
  offering: Offering;
  lockedKind?: "BOOKABLE" | "INFO";
  saveLabel: string;
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState(
    async (prev: SettingsActionState, formData: FormData) => {
      const result = await saveOfferingAction(prev, formData);
      if (result.saved) onClose();
      return result;
    },
    INITIAL,
  );

  return (
    <div className="offering-card offering-card-editing">
      <form className="auth-form" action={action}>
        <OfferingFields offering={offering} lockedKind={lockedKind} />
        {state.error ? <p className="form-error">{state.error}</p> : null}
        <div className="offering-edit-actions">
          <button className="ghost-link" type="submit" disabled={pending}>
            {pending ? "Saving" : saveLabel}
          </button>
          <button className="btn-tiny" type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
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
    </div>
  );
}
