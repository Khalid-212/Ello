import type { CSSProperties } from "react";

type Speaker = "ring" | "ello" | "caller" | "gap";

type Note = { x: number; tick: number; who: string; text: string; ello: boolean };

export type CallScript = {
  id: "inbound" | "outbound";
  label: string;
  title: string;
  other: string;
  duration: string;
  ringLabel: string;
  caption: string;
  aria: string;
  segments: Array<[from: number, to: number, speaker: Speaker]>;
  notes: Note[];
  receipt: { status: string; main: string; detail: string; ref: string };
};

export const CALLS: CallScript[] = [
  {
    id: "inbound",
    label: "Incoming",
    title: "Riverside Auto Care · main line",
    other: "Caller",
    duration: "0:26",
    ringLabel: "RING",
    caption:
      "A customer calls. Ello picks up on the first ring, and the booking is on the desk before they hang up.",
    aria: "A 26 second incoming call. Ello picks up on the first ring, the caller asks for an oil change on Tuesday, Ello offers 10:30, the caller says yes, and the booking is written with reference K7MP2.",
    segments: [
      [0, 44, "ring"],
      [60, 236, "ello"],
      [252, 452, "caller"],
      [470, 680, "ello"],
      [698, 756, "caller"],
      [774, 846, "ello"],
    ],
    notes: [
      { x: 60, tick: -40, who: "ELLO · 0:01", text: "Riverside Auto Care, this is Ello.", ello: true },
      { x: 470, tick: -44, who: "ELLO · 0:12", text: "Tuesday at 10:30 is open. Shall I book it?", ello: true },
      { x: 252, tick: 34, who: "CALLER · 0:04", text: "Anything Tuesday for an oil change?", ello: false },
      { x: 698, tick: 20, who: "CALLER · 0:21", text: "Yes, please.", ello: false },
    ],
    receipt: { status: "BOOKED", main: "Tue 10:30 AM", detail: "Oil change · 45 min", ref: "REF K7MP2" },
  },
  {
    id: "outbound",
    label: "Campaign",
    title: "Fall oil change · calling Maya R.",
    other: "Customer",
    duration: "0:24",
    ringLabel: "DIALING",
    caption:
      "Ello calls a subscriber who opted in, delivers this week’s offer, and books them while they’re on the line.",
    aria: "A 24 second campaign call. Ello calls Maya, offers 20% off an oil change this week, she asks for Saturday, and Ello books 9:00 AM with code FALL20.",
    segments: [
      [0, 44, "ring"],
      [60, 110, "caller"],
      [126, 400, "ello"],
      [416, 560, "caller"],
      [576, 770, "ello"],
      [786, 846, "caller"],
    ],
    notes: [
      { x: 126, tick: -44, who: "ELLO · 0:04", text: "Hi Maya, oil changes are 20% off this week.", ello: true },
      { x: 576, tick: -40, who: "ELLO · 0:17", text: "Saturday at 9:00 is yours. Code FALL20.", ello: true },
      { x: 60, tick: 18, who: "MAYA · 0:02", text: "Hello?", ello: false },
      { x: 416, tick: 30, who: "MAYA · 0:12", text: "Could I come in Saturday?", ello: false },
      { x: 786, tick: 18, who: "MAYA · 0:23", text: "Perfect.", ello: false },
    ],
    receipt: { status: "OFFER TAKEN", main: "Sat 9:00 AM", detail: "20% off · FALL20", ref: "REF M3KD8" },
  },
];

const WAVE_END = 846;
const CENTER = 132;
const STEP = 5;

function bars(segments: CallScript["segments"]) {
  const out: Array<{ x: number; h: number; speaker: Speaker; i: number }> = [];
  for (let x = 0, i = 0; x < WAVE_END; x += STEP, i += 1) {
    const segment = segments.find(([from, to]) => x >= from && x < to);
    if (!segment) {
      out.push({ x, h: 1.5, speaker: "gap", i });
      continue;
    }
    const [from, to, speaker] = segment;
    if (speaker === "ring") {
      const pulse = Math.floor(x / 11) % 2 === 0;
      out.push({ x, h: pulse ? 9 : 1.5, speaker, i });
      continue;
    }
    const t = (x - from) / (to - from);
    const envelope = 0.3 + 0.7 * Math.sin(Math.PI * t);
    const grain =
      0.35 + 0.65 * Math.abs(Math.sin(i * 1.71) * Math.cos(i * 0.37 + 0.8));
    const peak = speaker === "ello" ? 58 : 46;
    out.push({
      x,
      h: Math.max(3, Math.round(peak * envelope * grain * 10) / 10),
      speaker,
      i,
    });
  }
  return out;
}

const WAVES = Object.fromEntries(CALLS.map((call) => [call.id, bars(call.segments)]));

function Line({ x, tick, who, text, ello }: Note) {
  const y = ello ? 44 : 226;
  const tickY = CENTER + tick;
  return (
    <g className={ello ? "strip-note strip-note-ello" : "strip-note"}>
      <path d={`M${x} ${tickY} V${ello ? y + 8 : y - 22}`} />
      <text x={x + 8} y={ello ? y - 14 : y - 10} className="strip-who">
        {who}
      </text>
      <text x={x + 8} y={ello ? y + 4 : y + 8} className="strip-said">
        {text}
      </text>
    </g>
  );
}

export function CallStrip({ call }: { call: CallScript }) {
  return (
    <div className="strip-scroll">
      <svg className="strip" viewBox="0 0 1000 260" role="img" aria-label={call.aria}>
        <path className="strip-axis" d={`M0 ${CENTER} H${WAVE_END}`} />

        {call.notes.map((note) => (
          <Line key={note.who} {...note} />
        ))}

        <g>
          {WAVES[call.id].map((bar) => (
            <rect
              key={bar.x}
              className={`strip-bar strip-${bar.speaker}`}
              x={bar.x}
              y={CENTER - bar.h / 2}
              width={2.4}
              height={bar.h}
              rx={1.2}
              style={{ "--i": bar.i } as CSSProperties}
            />
          ))}
        </g>

        <text x={0} y={CENTER - 18} className="strip-who">
          {call.ringLabel}
        </text>

        <g className="strip-head">
          <path d={`M0 ${CENTER - 74} V${CENTER + 74}`} />
        </g>

        <g className="strip-receipt" transform="translate(866 82)">
          <rect width={134} height={100} rx={8} />
          <circle cx={18} cy={20} r={4} className="strip-live" />
          <text x={30} y={24} className="strip-who strip-who-hi">
            {call.receipt.status}
          </text>
          <text x={14} y={50} className="strip-receipt-main">
            {call.receipt.main}
          </text>
          <text x={14} y={68} className="strip-said strip-said-sm">
            {call.receipt.detail}
          </text>
          <text x={14} y={86} className="strip-who">
            {call.receipt.ref}
          </text>
        </g>
      </svg>
    </div>
  );
}
