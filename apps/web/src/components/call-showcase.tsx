"use client";

import { useState } from "react";
import { CALLS, CallStrip } from "@/components/call-strip";

export function CallShowcase() {
  const [active, setActive] = useState(CALLS[0].id);
  const call = CALLS.find((item) => item.id === active) ?? CALLS[0];

  return (
    <figure className="lp-call">
      <div className="lp-call-bar">
        <div className="lp-call-tabs" role="tablist" aria-label="Example calls">
          {CALLS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`call-tab-${item.id}`}
              aria-selected={item.id === active}
              aria-controls="call-panel"
              className={item.id === active ? "lp-call-tab is-active" : "lp-call-tab"}
              onClick={() => setActive(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="lp-call-title">
          <span className="lp-pulse" aria-hidden="true" />
          {call.title}
        </span>
        <span className="lp-legend">
          <span>
            <i className="lp-key lp-key-ello" /> Ello
          </span>
          <span>
            <i className="lp-key lp-key-caller" /> {call.other}
          </span>
          <span className="lp-mono">{call.duration}</span>
        </span>
      </div>
      <div id="call-panel" role="tabpanel" aria-labelledby={`call-tab-${call.id}`}>
        <CallStrip key={call.id} call={call} />
      </div>
      <figcaption>{call.caption}</figcaption>
    </figure>
  );
}
