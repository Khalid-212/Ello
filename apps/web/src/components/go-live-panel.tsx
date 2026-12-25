"use client";

import { useActionState } from "react";
import {
  goLiveAction,
  takeOfflineAction,
  type LaunchActionState,
} from "@/app/actions/launch";
import type { LaunchStatus } from "@ello/core";

const INITIAL: LaunchActionState = {};

export function GoLivePanel({
  disabled,
  launch,
}: {
  disabled?: boolean;
  launch: LaunchStatus;
}) {
  const [liveState, liveAction, livePending] = useActionState(
    goLiveAction,
    INITIAL,
  );
  const [offlineState, offlineAction, offlinePending] = useActionState(
    takeOfflineAction,
    INITIAL,
  );

  return (
    <div className="go-live-panel" id="live">
      <p className="number-assigned">
        Status{" "}
        <span className={`pill ${launch.live ? "pill-live" : ""}`}>
          {launch.status}
        </span>
      </p>
      {launch.live ? (
        <p className="dashboard-sub">
          The public Line is open. Callers with the link can reach this
          business without signing in.
        </p>
      ) : (
        <p className="dashboard-sub">
          Going live opens the public Line. A phone number is optional. Hours,
          at least one offering, and a greeting are required.
        </p>
      )}

      {launch.blockers.length > 0 ? (
        <ul className="launch-blockers">
          {launch.blockers.map((step) => (
            <li key={step.id}>
              <a href={step.href}>{step.label}</a>
              <span>{step.hint}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {liveState.error || offlineState.error ? (
        <p className="form-error">{liveState.error ?? offlineState.error}</p>
      ) : null}
      {liveState.saved || offlineState.saved ? (
        <p className="form-saved">{liveState.saved ?? offlineState.saved}</p>
      ) : null}

      {disabled ? (
        <p className="dashboard-sub">
          Only an owner or admin can change live status.
        </p>
      ) : launch.live ? (
        <form action={offlineAction}>
          <button className="ghost-link" type="submit" disabled={offlinePending}>
            {offlinePending ? "Saving" : "Take offline"}
          </button>
        </form>
      ) : (
        <form action={liveAction}>
          <button
            className="answer"
            type="submit"
            disabled={livePending || !launch.canGoLive}
          >
            {livePending ? "Saving" : "Go live"}
          </button>
        </form>
      )}
    </div>
  );
}
