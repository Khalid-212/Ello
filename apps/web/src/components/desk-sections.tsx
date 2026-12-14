import Link from "next/link";
import {
  displayLabel,
  fieldSummary,
  formatPhone,
  formatSummary,
  formatWhen,
  statusClass,
} from "@/lib/desk";

type FollowUpRow = {
  id: string;
  reason: string;
  createdAt: Date;
  customer: { fullName: string; phoneE164: string } | null;
  call: { id: string; fromE164: string | null; startedAt: Date } | null;
};

type CallRow = {
  id: string;
  outcome: string;
  summary: string | null;
  startedAt: Date;
  fromE164: string | null;
  customer: { fullName: string; phoneE164: string } | null;
  followUps: Array<{ id: string; reason: string }>;
};

type AppointmentRow = {
  id: string;
  startsAt: Date;
  reference: string;
  status: string;
  fieldValues: unknown;
  customer: { fullName: string };
  service: { name: string } | null;
};

export function AttentionList({
  items,
  timeZone,
}: {
  items: FollowUpRow[];
  timeZone: string;
}) {
  if (items.length === 0) {
    return <p className="dash-empty">Nothing waiting. New messages land here.</p>;
  }
  return (
    <ul className="attention-list">
      {items.map((item) => {
        const phone = item.customer?.phoneE164 ?? item.call?.fromE164 ?? null;
        const name = item.customer?.fullName?.trim() || "Caller";
        const when = formatWhen(item.call?.startedAt ?? item.createdAt, timeZone);
        return (
          <li key={item.id}>
            <div className="attention-main">
              <div className="attention-top">
                <span className={`tag ${statusClass("OPEN")}`}>Message</span>
                <strong title={name}>{name}</strong>
                <time className="when" dateTime={(item.call?.startedAt ?? item.createdAt).toISOString()}>
                  {when}
                </time>
              </div>
              {phone ? <p className="attention-phone">{formatPhone(phone)}</p> : null}
              <p className="attention-reason">{item.reason}</p>
            </div>
            {item.call?.id ? (
              <Link className="btn-tiny" href={`/dashboard/calls/${item.call.id}`}>
                Open
              </Link>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function CallsTable({
  calls,
  timeZone,
}: {
  calls: CallRow[];
  timeZone: string;
}) {
  if (calls.length === 0) {
    return (
      <p className="dash-empty">No calls yet. Answer the line to log the first one.</p>
    );
  }
  return (
    <div className="table-wrap">
      <table className="desk-table">
        <colgroup>
          <col className="col-when" />
          <col className="col-who" />
          <col className="col-outcome" />
          <col />
          <col className="col-action" />
        </colgroup>
        <thead>
          <tr>
            <th>When</th>
            <th>Caller</th>
            <th>Outcome</th>
            <th>Summary</th>
            <th>
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {calls.map((call) => {
            const phone = call.customer?.phoneE164 ?? call.fromE164;
            const name = call.customer?.fullName?.trim() || "Caller";
            const openMessage = call.followUps[0];
            const summary = call.summary
              ? formatSummary(call.summary, timeZone)
              : openMessage?.reason || "—";
            return (
              <tr key={call.id}>
                <td className="desk-when">
                  <time dateTime={call.startedAt.toISOString()}>
                    {formatWhen(call.startedAt, timeZone)}
                  </time>
                </td>
                <td className="cell-who">
                  <strong title={name}>{name}</strong>
                  {phone ? <span>{formatPhone(phone)}</span> : null}
                </td>
                <td>
                  <span className="tag-stack">
                    <span className={`tag ${statusClass(call.outcome)}`}>
                      {displayLabel(call.outcome)}
                    </span>
                    {openMessage ? (
                      <span className={`tag ${statusClass("OPEN")}`}>Needs you</span>
                    ) : null}
                  </span>
                </td>
                <td>
                  <p className="cell-clamp" title={summary}>
                    {summary}
                  </p>
                </td>
                <td className="cell-action">
                  <Link className="btn-tiny" href={`/dashboard/calls/${call.id}`}>
                    Details
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function BookingsTable({
  appointments,
  timeZone,
}: {
  appointments: AppointmentRow[];
  timeZone: string;
}) {
  if (appointments.length === 0) {
    return (
      <p className="dash-empty">
        No upcoming appointments. Bookings from the line appear here.
      </p>
    );
  }
  return (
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
            <th>Booking</th>
            <th>Details</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {appointments.map((appointment) => {
            const name = appointment.customer.fullName;
            const service = appointment.service?.name ?? "No service";
            const details = fieldSummary(appointment.fieldValues);
            return (
              <tr key={appointment.id}>
                <td className="desk-when">
                  <time dateTime={appointment.startsAt.toISOString()}>
                    {formatWhen(appointment.startsAt, timeZone)}
                  </time>
                </td>
                <td className="cell-who">
                  <strong title={name}>{name}</strong>
                  <span>
                    {service}
                    <span className="cell-dot" aria-hidden="true">
                      ·
                    </span>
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
  );
}
