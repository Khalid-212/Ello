import Link from "next/link";
import { getStaffDashboard } from "@ello/core";
import { CallMixChart } from "@/components/call-mix-chart";
import {
  AttentionList,
  BookingsTable,
  CallsTable,
} from "@/components/desk-sections";
import { formatPhone } from "@/lib/desk";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function DashboardPage() {
  const member = await requirePageMember();
  const dashboard = await getStaffDashboard(member.ctx);

  if (!dashboard) {
    return (
      <main className="page">
        <header className="page-head">
          <p className="page-eyebrow">Desk</p>
          <h1>Overview</h1>
          <p>No business records are available yet.</p>
        </header>
      </main>
    );
  }

  const {
    business,
    appointments,
    recentCalls,
    openFollowUps,
    upcomingCount,
    callsToday,
    bookedCalls,
    openFollowUpCount,
    callMix,
  } = dashboard;

  return (
    <main className="page">
      <header className="page-head">
        <p className="page-eyebrow">Desk</p>
        <h1>{business.name}</h1>
        <p className="dashboard-sub">
          {business.addressLine1}, {business.city}
          {business.region ? `, ${business.region}` : ""} {business.postalCode}
          {" · "}
          <span className="nowrap">{formatPhone(business.phone)}</span>
        </p>
      </header>

      <section className="sheet">
        <section className="metric-row" aria-label="Today">
          <article className="metric">
            <span>Needs you</span>
            <strong>{openFollowUpCount}</strong>
          </article>
          <article className="metric">
            <span>Upcoming</span>
            <strong>{upcomingCount}</strong>
          </article>
          <article className="metric">
            <span>Calls · 24h</span>
            <strong>{callsToday}</strong>
          </article>
          <article className="metric">
            <span>Booked</span>
            <strong>{bookedCalls}</strong>
          </article>
        </section>

        <div className="sheet-section sheet-section-tight">
          <div className="panel-head">
            <h2>Call mix</h2>
          </div>
          <CallMixChart
            phone={callMix.phone}
            webTest={callMix.webTest}
            messages={callMix.messages}
          />
        </div>

        <section className="sheet-section">
          <div className="panel-head">
            <h2>Needs attention</h2>
            <Link className="panel-link" href="/dashboard/calls">
              All calls
            </Link>
          </div>
          <AttentionList
            items={openFollowUps.slice(0, 5)}
            timeZone={business.timezone}
          />
        </section>

        <section className="sheet-section">
          <div className="panel-head">
            <h2>Latest calls</h2>
            <Link className="panel-link" href="/dashboard/calls">
              View all
            </Link>
          </div>
          <CallsTable
            calls={recentCalls.slice(0, 8)}
            timeZone={business.timezone}
          />
        </section>

        <section className="sheet-section">
          <div className="panel-head">
            <h2>Upcoming</h2>
            <Link className="panel-link" href="/dashboard/bookings">
              View all
            </Link>
          </div>
          <BookingsTable
            appointments={appointments.slice(0, 6)}
            timeZone={business.timezone}
          />
        </section>
      </section>
    </main>
  );
}
