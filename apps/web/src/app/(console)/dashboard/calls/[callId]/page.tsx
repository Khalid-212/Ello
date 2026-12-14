import Link from "next/link";
import { notFound } from "next/navigation";
import { getBusinessForTenant, getCallDetail } from "@ello/core";
import { markFollowUpDoneAction } from "@/app/actions/follow-up";
import {
  displayLabel,
  eventText,
  fieldSummary,
  formatPhone,
  formatSummary,
  formatWhen,
  statusClass,
} from "@/lib/desk";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function CallDetailPage({
  params,
}: {
  params: Promise<{ callId: string }>;
}) {
  const member = await requirePageMember();
  const { callId } = await params;
  const [business, call] = await Promise.all([
    getBusinessForTenant(member.ctx),
    getCallDetail(member.ctx, callId),
  ]);
  if (!business || !call) notFound();

  const phone = call.customer?.phoneE164 ?? call.fromE164;
  const name = call.customer?.fullName?.trim() || "Caller";
  const openFollowUps = call.followUps.filter((item) => item.status === "OPEN");
  const transcript = call.events.filter((event) => event.type === "TRANSCRIPT");
  const tools = call.events.filter(
    (event) => event.type === "TOOL_CALL" || event.type === "TOOL_RESULT",
  );

  return (
    <main className="page">
      <header className="page-head">
        <p className="page-eyebrow">
          <Link href="/dashboard/calls">Calls</Link>
          <span aria-hidden="true"> / </span>
          Detail
        </p>
        <div className="page-title-row">
          <h1 title={name}>{name}</h1>
          <span className={`tag ${statusClass(call.outcome)}`}>
            {displayLabel(call.outcome)}
          </span>
        </div>
        <p className="dashboard-sub">
          <span className="nowrap">{formatPhone(phone)}</span>
          {" · "}
          {displayLabel(call.source)}
          {" · "}
          <span className="nowrap">{formatWhen(call.startedAt, business.timezone)}</span>
          {call.endedAt ? (
            <>
              {" – "}
              <span className="nowrap">
                {formatWhen(call.endedAt, business.timezone)}
              </span>
            </>
          ) : null}
        </p>
      </header>

      <section className="sheet">
        <dl className="fact-strip">
          <div>
            <dt>Phone</dt>
            <dd>{formatPhone(phone)}</dd>
          </div>
          <div>
            <dt>Started</dt>
            <dd>{formatWhen(call.startedAt, business.timezone)}</dd>
          </div>
          <div>
            <dt>Ended</dt>
            <dd>
              {call.endedAt
                ? formatWhen(call.endedAt, business.timezone)
                : "Still open"}
            </dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>{displayLabel(call.source)}</dd>
          </div>
        </dl>

        {call.summary ? (
          <section className="sheet-section">
            <div className="panel-head">
              <h2>Summary</h2>
            </div>
            <p className="sheet-prose">
              {formatSummary(call.summary, business.timezone)}
            </p>
          </section>
        ) : null}

        <section className="sheet-section">
          <div className="panel-head">
            <h2>Messages</h2>
            <span className="panel-note">
              {openFollowUps.length} open · {call.followUps.length} total
            </span>
          </div>
          {call.followUps.length === 0 ? (
            <p className="dash-empty">No message was taken on this call.</p>
          ) : (
            <ul className="attention-list">
              {call.followUps.map((item) => (
                <li key={item.id}>
                  <div className="attention-main">
                    <div className="attention-top">
                      <span className={`tag ${statusClass(item.status)}`}>
                        {displayLabel(item.status)}
                      </span>
                      <time className="when" dateTime={item.createdAt.toISOString()}>
                        {formatWhen(item.createdAt, business.timezone)}
                      </time>
                    </div>
                    <p className="attention-reason">{item.reason}</p>
                  </div>
                  {item.status === "OPEN" ? (
                    <form action={markFollowUpDoneAction}>
                      <input type="hidden" name="followUpId" value={item.id} />
                      <input type="hidden" name="callId" value={call.id} />
                      <button className="btn-tiny" type="submit">
                        Mark done
                      </button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        {call.appointments.length > 0 ? (
          <section className="sheet-section">
            <div className="panel-head">
              <h2>Bookings from this call</h2>
            </div>
            <div className="table-wrap">
              <table className="desk-table">
                <colgroup>
                  <col className="col-when" />
                  <col className="col-who" />
                  <col />
                  <col className="col-outcome" />
                </colgroup>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Service</th>
                    <th>Details</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {call.appointments.map((appointment) => {
                    const details = fieldSummary(appointment.fieldValues);
                    const service = appointment.service?.name ?? "No service";
                    return (
                      <tr key={appointment.id}>
                        <td className="desk-when">
                          {formatWhen(appointment.startsAt, business.timezone)}
                        </td>
                        <td className="cell-who">
                          <strong title={service}>{service}</strong>
                          <span>
                            <code>{appointment.reference}</code>
                          </span>
                        </td>
                        <td>
                          <p className="cell-clamp" title={details}>
                            {details}
                          </p>
                        </td>
                        <td>
                          <span className={`tag ${statusClass(appointment.status)}`}>
                            {displayLabel(appointment.status)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <section className="sheet-section">
          <div className="panel-head">
            <h2>Conversation</h2>
            <span className="panel-note">
              {transcript.length} turns
              {tools.length ? ` · ${tools.length} tool events` : ""}
            </span>
          </div>
          {transcript.length === 0 ? (
            <p className="dash-empty">
              No transcript saved for this call yet. Retell webhooks need a working
              signature key for turns to appear here.
            </p>
          ) : (
            <ol className="transcript-log">
              {transcript.map((event) => (
                <li key={event.id}>
                  <span>
                    {event.role === "assistant" || event.role === "ello"
                      ? "Ello"
                      : "Caller"}
                  </span>
                  <p>{eventText(event.payload)}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </section>
    </main>
  );
}
