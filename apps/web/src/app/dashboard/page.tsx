import Link from "next/link";
import { connection } from "next/server";
import {
  formatOpeningHours,
  formatPriceFromPence,
  getDealershipBySlug,
} from "@ello/core";
import { prisma } from "@ello/db";

function formatWhen(value: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

function outcomeClass(outcome: string) {
  switch (outcome) {
    case "BOOKED":
      return "tag-booked";
    case "INFO":
      return "tag-info";
    case "IN_PROGRESS":
      return "tag-live";
    case "FAILED":
    case "ABANDONED":
      return "tag-fail";
    default:
      return "tag-muted";
  }
}

export default async function DashboardPage() {
  await connection();
  const now = new Date();
  const sinceYesterday = new Date(now.getTime() - 1000 * 60 * 60 * 24);
  const dealership = await getDealershipBySlug();

  if (!dealership) {
    return (
      <main className="dashboard">
        <p className="call-kicker">Staff view</p>
        <h1>Dashboard</h1>
        <p>
          No dealership data yet. Run{" "}
          <code className="inline-code">npm run db:seed</code> to load AutoCare
          Motors.
        </p>
        <Link className="answer-link" href="/receptionist">
          Open receptionist
        </Link>
      </main>
    );
  }

  const [appointments, recentCalls, counts] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        dealershipId: dealership.id,
        status: { in: ["PENDING", "CONFIRMED"] },
        startsAt: { gte: sinceYesterday },
      },
      include: {
        customer: true,
        vehicle: true,
        serviceType: true,
      },
      orderBy: { startsAt: "asc" },
      take: 20,
    }),
    prisma.call.findMany({
      where: { dealershipId: dealership.id },
      include: {
        turns: { orderBy: { createdAt: "asc" }, take: 6 },
        appointments: {
          include: { serviceType: true, vehicle: true },
          take: 1,
        },
      },
      orderBy: { startedAt: "desc" },
      take: 12,
    }),
    prisma.$transaction([
      prisma.appointment.count({
        where: {
          dealershipId: dealership.id,
          status: "CONFIRMED",
          startsAt: { gte: now },
        },
      }),
      prisma.call.count({
        where: {
          dealershipId: dealership.id,
          startedAt: { gte: sinceYesterday },
        },
      }),
      prisma.call.count({
        where: { dealershipId: dealership.id, outcome: "BOOKED" },
      }),
    ]),
  ]);

  const [upcomingCount, callsToday, bookedCalls] = counts;

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <div>
          <p className="call-kicker">Staff desk</p>
          <h1>{dealership.name}</h1>
          <p className="dashboard-sub">
            {dealership.addressLine1}, {dealership.city} {dealership.postcode} ·{" "}
            {dealership.phone}
          </p>
        </div>
        <div className="dashboard-actions">
          <Link className="ghost-link" href="/">
            Home
          </Link>
          <Link className="answer-link" href="/receptionist">
            Answer line
          </Link>
        </div>
      </header>

      <section className="stat-row">
        <article className="stat-card">
          <span>Upcoming bookings</span>
          <strong>{upcomingCount}</strong>
        </article>
        <article className="stat-card">
          <span>Calls · 24h</span>
          <strong>{callsToday}</strong>
        </article>
        <article className="stat-card">
          <span>Booked calls</span>
          <strong>{bookedCalls}</strong>
        </article>
        <article className="stat-card">
          <span>Active services</span>
          <strong>{dealership.serviceTypes.length}</strong>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="dash-panel dash-span">
          <div className="panel-head">
            <h2>Diary</h2>
            <span className="panel-note">Confirmed / pending from tomorrow-facing window</span>
          </div>
          {appointments.length === 0 ? (
            <p className="dash-empty">
              No upcoming appointments. Book one from the receptionist line.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="desk-table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Customer</th>
                    <th>Vehicle</th>
                    <th>Service</th>
                    <th>Code</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((appointment) => (
                    <tr key={appointment.id}>
                      <td>{formatWhen(appointment.startsAt)}</td>
                      <td>{appointment.customer.fullName}</td>
                      <td>{appointment.vehicle.registration}</td>
                      <td>{appointment.serviceType.name}</td>
                      <td>
                        <code>{appointment.confirmationCode}</code>
                      </td>
                      <td>
                        <span className={`tag ${outcomeClass(appointment.status)}`}>
                          {appointment.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article className="dash-panel dash-span">
          <div className="panel-head">
            <h2>Recent calls</h2>
            <span className="panel-note">Includes tool bookings from the web line</span>
          </div>
          {recentCalls.length === 0 ? (
            <p className="dash-empty">
              No calls logged yet. Take a receptionist call and book a slot.
            </p>
          ) : (
            <ul className="call-feed">
              {recentCalls.map((call) => (
                <li key={call.id}>
                  <div className="call-feed-top">
                    <span className={`tag ${outcomeClass(call.outcome)}`}>
                      {call.outcome}
                    </span>
                    <time>{formatWhen(call.startedAt)}</time>
                  </div>
                  <p className="call-summary">
                    {call.summary ?? "No summary"}
                  </p>
                  {call.appointments[0] ? (
                    <p className="call-booking">
                      Linked booking: {call.appointments[0].serviceType.name} ·{" "}
                      {call.appointments[0].vehicle.registration} ·{" "}
                      {call.appointments[0].confirmationCode}
                    </p>
                  ) : null}
                  {call.turns.length > 0 ? (
                    <div className="call-turns">
                      {call.turns.map((turn) => (
                        <p key={turn.id}>
                          <strong>{turn.role === "ello" ? "Ello" : "Caller"}:</strong>{" "}
                          {turn.text}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="dash-panel">
          <h2>Services</h2>
          <ul className="dash-list">
            {dealership.serviceTypes.map((service) => (
              <li key={service.id}>
                <div>
                  <strong>{service.name}</strong>
                  <p>{service.description}</p>
                </div>
                <span>
                  {service.durationMinutes} min
                  {service.priceFromPence != null
                    ? ` · from ${formatPriceFromPence(service.priceFromPence)}`
                    : ""}
                </span>
              </li>
            ))}
          </ul>
        </article>

        <article className="dash-panel">
          <h2>Hours & transfers</h2>
          <ul className="dash-list compact">
            {formatOpeningHours(dealership.openingHours).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <h2 className="dash-subheading">Transfer targets</h2>
          <ul className="dash-list compact">
            {dealership.transferTargets.map((target) => (
              <li key={target.id}>
                {target.name} · {target.role}
                {target.extension ? ` · ext ${target.extension}` : ""}
              </li>
            ))}
          </ul>
        </article>
      </section>
    </main>
  );
}
