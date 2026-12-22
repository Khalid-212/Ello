import Link from "next/link";
import { CallShowcase } from "@/components/call-showcase";
import { getSession } from "@/lib/session";
import "./landing.css";

export const instant = false;

const OUTCOMES = [
  {
    tag: "Booked",
    tone: "booked",
    title: "It books the appointment",
    copy: "Ello checks your hours and open slots, confirms the time out loud, and writes the booking with a reference the caller can repeat back.",
  },
  {
    tag: "Message",
    tone: "message",
    title: "It takes a message",
    copy: "When the caller needs a person, Ello says so plainly, takes their name, number, and reason, and leaves it on the desk for a call back.",
  },
  {
    tag: "Answered",
    tone: "answered",
    title: "It answers the question",
    copy: "Hours, services, and starting prices come from what you entered. If the answer isn’t there, Ello says it doesn’t know.",
  },
];

const STEPS = [
  {
    title: "Bring your list",
    copy: "Export a segment from any tool you use, and drop in the CSV. Consent records come with it.",
  },
  {
    title: "Choose who hears it",
    copy: "Filter by tag, location, or last visit. Anyone who opted out or never agreed to calls is left out automatically.",
  },
  {
    title: "Write the offer",
    copy: "What it is, when it ends, and the code. Ello delivers exactly that, answers questions, and books on the spot.",
  },
  {
    title: "Ello makes the calls",
    copy: "At reasonable hours in each customer’s time zone. Results and opt-outs export back to your list.",
  },
];

const CAMPAIGN_STATS = [
  { label: "Reached", value: "768" },
  { label: "Offer taken", value: "141" },
  { label: "Call back", value: "37" },
  { label: "Opted out", value: "12" },
];

const LEDGER = [
  {
    time: "7:52 AM",
    direction: "in",
    who: "(512) ···-0183",
    tag: "Booked",
    tone: "booked",
    note: "Brake inspection · Thu 9:00 AM · ref Q4N8T",
  },
  {
    time: "8:14 AM",
    direction: "in",
    who: "(737) ···-4410",
    tag: "Message",
    tone: "message",
    note: "Wants a quote for a timing belt. Call back after 11.",
  },
  {
    time: "10:05 AM",
    direction: "out",
    who: "Maya R.",
    tag: "Offer taken",
    tone: "booked",
    note: "Fall oil change · Sat 9:00 AM · code FALL20",
  },
  {
    time: "10:09 AM",
    direction: "out",
    who: "Devon K.",
    tag: "Opted out",
    tone: "answered",
    note: "Asked not to be called. Removed from future campaigns.",
  },
  {
    time: "10:31 AM",
    direction: "in",
    who: "(512) ···-7726",
    tag: "Answered",
    tone: "answered",
    note: "Asked if you’re open Saturday. Told 8:30–1:00.",
  },
];

const RULES = [
  {
    title: "Only calls people who said yes",
    copy: "Campaign calls go to contacts with consent on file. No consent, no call.",
  },
  {
    title: "Stops the moment it’s asked",
    copy: "“Please don’t call” ends the call politely and keeps that number out of every future campaign.",
  },
  {
    title: "Sticks to what you set",
    copy: "Prices, open slots, and offers come from you. Ello never invents a discount to close a sale.",
  },
  {
    title: "Keeps reasonable hours",
    copy: "Bookings follow your opening hours. Campaign calls go out only during daytime hours, local to each customer.",
  },
];

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <path
        d="M3 8h10M9 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Direction({ direction }: { direction: string }) {
  const incoming = direction === "in";
  return (
    <span
      className={incoming ? "lp-dir" : "lp-dir lp-dir-out"}
      title={incoming ? "Incoming call" : "Campaign call"}
    >
      <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
        <path
          d={incoming ? "M12 4 4 12M4 6v6h6" : "M4 12 12 4M6 4h6v6"}
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="sr-only">{incoming ? "Incoming" : "Campaign"}</span>
    </span>
  );
}

export default async function Home() {
  const session = await getSession();
  const signedIn = Boolean(session?.user);

  return (
    <div className="lp">
      <a className="lp-skip" href="#main">
        Skip to content
      </a>

      <header className="lp-nav">
        <div className="lp-wrap lp-nav-row">
          <Link className="lp-brand" href="/">
            <span className="lp-brand-mark" aria-hidden="true" />
            Ello
          </Link>
          <nav aria-label="Main navigation">
            <a href="#answer">Answering</a>
            <a href="#campaigns">Campaigns</a>
            <a href="#desk">The desk</a>
            {signedIn ? (
              <Link className="lp-nav-cta" href="/dashboard">
                Open desk
              </Link>
            ) : (
              <>
                <Link href="/sign-in">Sign in</Link>
                <Link className="lp-nav-cta" href="/sign-up">
                  Get started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="lp-hero">
          <div className="lp-wrap">
            <p className="lp-status">
              <span className="lp-pulse" aria-hidden="true" />
              AI voice agents for your business line
            </p>
            <div className="lp-hero-grid">
              <h1>
                Every call answered.
                <br />
                <span>Every offer delivered.</span>
              </h1>
              <div className="lp-hero-side">
                <p>
                  Ello picks up when customers call and books them in. When you
                  have something to say, it calls them with the offer, so it
                  doesn’t get lost in a text thread.
                </p>
                <div className="lp-actions">
                  <Link
                    className="lp-btn lp-btn-primary"
                    href={signedIn ? "/dashboard" : "/sign-up"}
                  >
                    {signedIn ? "Open desk" : "Get started"}
                    <Arrow />
                  </Link>
                  <a className="lp-btn lp-btn-quiet" href="#answer">
                    How it works
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="lp-wrap">
            <CallShowcase />
          </div>
        </section>

        <section className="lp-section" id="answer">
          <div className="lp-wrap lp-split">
            <div className="lp-split-head">
              <p className="lp-eyebrow">When customers call</p>
              <h2>No voicemail. No dead air.</h2>
              <p>
                Every call ends with a clear outcome, written to the desk with
                the transcript beside it.
              </p>
            </div>
            <ol className="lp-outcomes">
              {OUTCOMES.map((item, index) => (
                <li key={item.tag}>
                  <span className="lp-mono lp-index">0{index + 1}</span>
                  <div>
                    <span className={`lp-tag lp-tag-${item.tone}`}>{item.tag}</span>
                    <h3>{item.title}</h3>
                    <p>{item.copy}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-section" id="campaigns">
          <div className="lp-wrap lp-split">
            <div className="lp-split-head">
              <p className="lp-eyebrow">
                When you have something to say
                <span className="lp-soon">Coming soon</span>
              </p>
              <h2>Your offer, said out loud.</h2>
              <p>
                Texts get skimmed. A friendly call gets heard. Pick who to
                reach, write the offer, and Ello calls each customer, answers
                their questions, and books the ones who say yes.
              </p>
            </div>
            <div className="lp-campaign-col">
              <div className="lp-campaign" aria-label="Example campaign">
                <div className="lp-campaign-head">
                  <div>
                    <strong>Fall oil change · 20% off</strong>
                    <span className="lp-mono">Example campaign</span>
                  </div>
                  <span className="lp-tag lp-tag-booked">Calling</span>
                </div>
                <dl className="lp-campaign-meta">
                  <div>
                    <dt className="lp-mono">Audience</dt>
                    <dd>Contact list · Austin · last visit 90+ days</dd>
                  </div>
                  <div>
                    <dt className="lp-mono">Window</dt>
                    <dd>Mon–Sat · 10 AM–7 PM local</dd>
                  </div>
                </dl>
                <div className="lp-progress">
                  <div className="lp-progress-row">
                    <span>1,240 contacts</span>
                    <span className="lp-mono">62% called</span>
                  </div>
                  <div className="lp-progress-track" aria-hidden="true">
                    <span style={{ width: "62%" }} />
                  </div>
                </div>
                <dl className="lp-campaign-stats">
                  {CAMPAIGN_STATS.map((stat) => (
                    <div key={stat.label}>
                      <dt className="lp-mono">{stat.label}</dt>
                      <dd>{stat.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <ol className="lp-steps">
                {STEPS.map((step, index) => (
                  <li key={step.title}>
                    <span className="lp-mono lp-index">0{index + 1}</span>
                    <div>
                      <h3>{step.title}</h3>
                      <p>{step.copy}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="lp-section" id="desk">
          <div className="lp-wrap">
            <div className="lp-section-head">
              <p className="lp-eyebrow">The desk</p>
              <h2>Open it with your coffee.</h2>
              <p>
                Calls in and calls out, in one list, already sorted. Read the
                outcome, skim the transcript, and ring back the ones that need
                you.
              </p>
            </div>
            <div className="lp-ledger" aria-label="Example desk">
              <div className="lp-ledger-head">
                <span>Today</span>
                <span className="lp-mono">Example · America/Chicago</span>
              </div>
              <ul>
                {LEDGER.map((row) => (
                  <li key={row.time}>
                    <span className="lp-mono lp-ledger-time">{row.time}</span>
                    <span className="lp-ledger-who">
                      <Direction direction={row.direction} />
                      <span className="lp-mono">{row.who}</span>
                    </span>
                    <span className={`lp-tag lp-tag-${row.tone}`}>{row.tag}</span>
                    <span className="lp-ledger-note">{row.note}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="lp-section">
          <div className="lp-wrap">
            <div className="lp-section-head">
              <p className="lp-eyebrow">Ground rules</p>
              <h2>Polite on every call.</h2>
              <p>
                Ello speaks for your business, so it follows your rules and the
                customer’s wishes, every time.
              </p>
            </div>
            <ol className="lp-rules">
              {RULES.map((rule, index) => (
                <li key={rule.title}>
                  <span className="lp-mono lp-index">0{index + 1}</span>
                  <h3>{rule.title}</h3>
                  <p>{rule.copy}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-close">
          <div className="lp-wrap lp-close-row">
            <h2>
              Answer every call.
              <br />
              <span>Make the ones that matter.</span>
            </h2>
            <div className="lp-actions">
              <Link
                className="lp-btn lp-btn-primary"
                href={signedIn ? "/dashboard" : "/sign-up"}
              >
                {signedIn ? "Open desk" : "Get started"}
                <Arrow />
              </Link>
              {signedIn ? null : (
                <Link className="lp-btn lp-btn-quiet" href="/sign-in">
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-row">
          <span className="lp-brand">
            <span className="lp-brand-mark" aria-hidden="true" />
            Ello
          </span>
          <nav className="lp-foot-links" aria-label="Footer">
            <a href="#answer">Answering</a>
            <a href="#campaigns">Campaigns</a>
            {signedIn ? (
              <Link href="/dashboard">Open desk</Link>
            ) : (
              <Link href="/sign-in">Sign in</Link>
            )}
            <span>© 2026 Ello</span>
          </nav>
        </div>
      </footer>
    </div>
  );
}
