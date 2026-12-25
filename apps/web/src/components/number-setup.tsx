"use client";

import { useActionState } from "react";
import {
  assignNumberAction,
  releaseNumberAction,
  saveForwardingAction,
  searchNumbersAction,
  type LaunchActionState,
} from "@/app/actions/launch";
import { formatPhone } from "@/lib/desk";

const INITIAL: LaunchActionState = {};

export function NumberSetup({
  disabled,
  assigned,
  shopPhone,
  usingFakeNumbers,
}: {
  disabled?: boolean;
  assigned: {
    e164: string;
    forwardedFromE164: string | null;
  } | null;
  shopPhone: string;
  usingFakeNumbers: boolean;
}) {
  const [searchState, searchAction, searchPending] = useActionState(
    searchNumbersAction,
    INITIAL,
  );
  const [assignState, assignAction, assignPending] = useActionState(
    assignNumberAction,
    INITIAL,
  );
  const [forwardState, forwardAction, forwardPending] = useActionState(
    saveForwardingAction,
    INITIAL,
  );
  const [releaseState, releaseAction, releasePending] = useActionState(
    releaseNumberAction,
    INITIAL,
  );

  return (
    <div className="number-setup">
      {usingFakeNumbers ? (
        <p className="settings-lead">
          Example numbers are used on this server. They are for setup and local
          testing.
        </p>
      ) : null}

      {assigned ? (
        <>
          <p className="number-assigned">
            Assigned number{" "}
            <span className="nowrap">{formatPhone(assigned.e164)}</span>
          </p>
          {assigned.forwardedFromE164 ? (
            <p className="dashboard-sub">
              Forwarding from{" "}
              <span className="nowrap">
                {formatPhone(assigned.forwardedFromE164)}
              </span>
              . Point that shop number to{" "}
              <span className="nowrap">{formatPhone(assigned.e164)}</span> with
              your carrier.
            </p>
          ) : (
            <p className="dashboard-sub">
              Callers can use this number once the business is live. To keep the
              shop number, forward it to this line.
            </p>
          )}

          <form className="auth-form" action={forwardAction}>
            <label className="field">
              <span>Shop number to forward</span>
              <input
                name="shopPhone"
                defaultValue={assigned.forwardedFromE164 ?? shopPhone}
                disabled={disabled}
                required
              />
            </label>
            <p className="dashboard-sub">
              After saving, turn on call forwarding with your carrier so that
              number rings Ello. All calls, busy, or no-answer forwarding all
              work.
            </p>
            {forwardState.error ? (
              <p className="form-error">{forwardState.error}</p>
            ) : null}
            {forwardState.saved ? (
              <p className="form-saved">{forwardState.saved}</p>
            ) : null}
            {disabled ? (
              <p className="dashboard-sub">
                Only an owner or admin can change numbers.
              </p>
            ) : (
              <button className="answer" type="submit" disabled={forwardPending}>
                {forwardPending ? "Saving" : "Save forwarding"}
              </button>
            )}
          </form>

          {disabled ? null : (
            <form className="auth-form number-release" action={releaseAction}>
              <label className="check-line">
                <input type="checkbox" name="confirm" required />
                Release this number
              </label>
              {releaseState.error ? (
                <p className="form-error">{releaseState.error}</p>
              ) : null}
              {releaseState.saved ? (
                <p className="form-saved">{releaseState.saved}</p>
              ) : null}
              <button className="hangup" type="submit" disabled={releasePending}>
                {releasePending ? "Releasing" : "Release number"}
              </button>
            </form>
          )}
        </>
      ) : (
        <>
          <form className="auth-form" action={searchAction}>
            <label className="field">
              <span>Area code</span>
              <input
                name="areaCode"
                inputMode="numeric"
                maxLength={3}
                defaultValue={searchState.areaCode ?? ""}
                disabled={disabled}
                required
              />
            </label>
            {searchState.error ? (
              <p className="form-error">{searchState.error}</p>
            ) : null}
            {assignState.error ? (
              <p className="form-error">{assignState.error}</p>
            ) : null}
            {assignState.saved ? (
              <p className="form-saved">{assignState.saved}</p>
            ) : null}
            {disabled ? (
              <p className="dashboard-sub">
                Only an owner or admin can search for a number.
              </p>
            ) : (
              <button className="answer" type="submit" disabled={searchPending}>
                {searchPending ? "Searching" : "Search numbers"}
              </button>
            )}
          </form>

          {searchState.numbers && searchState.numbers.length > 0 ? (
            <ul className="number-results">
              {searchState.numbers.map((number) => (
                <li key={number.providerNumberId}>
                  <div>
                    <strong className="nowrap">{formatPhone(number.e164)}</strong>
                    <span>
                      {[number.locality, number.region].filter(Boolean).join(", ")}
                    </span>
                  </div>
                  {disabled ? null : (
                    <form action={assignAction}>
                      <input
                        type="hidden"
                        name="areaCode"
                        value={searchState.areaCode ?? ""}
                      />
                      <input
                        type="hidden"
                        name="providerNumberId"
                        value={number.providerNumberId}
                      />
                      <button
                        className="ghost-link"
                        type="submit"
                        disabled={assignPending}
                      >
                        Use this number
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </div>
  );
}
