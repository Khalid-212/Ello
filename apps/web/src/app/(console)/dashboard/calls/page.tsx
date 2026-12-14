import Link from "next/link";
import { getStaffDashboard } from "@ello/core";
import { CallMixChart } from "@/components/call-mix-chart";
import { AttentionList, CallsTable } from "@/components/desk-sections";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function CallsPage() {
  const member = await requirePageMember();
  const dashboard = await getStaffDashboard(member.ctx);

  if (!dashboard) {
    return (
      <main className="page">
        <header className="page-head">
          <p className="page-eyebrow">Calls</p>
          <h1>Calls</h1>
          <p>No business records are available yet.</p>
        </header>
      </main>
    );
  }

  const { business, recentCalls, openFollowUps, callMix } = dashboard;

  return (
    <main className="page">
      <header className="page-head">
        <p className="page-eyebrow">Calls</p>
        <h1>Calls</h1>
        <p className="dashboard-sub">
          Messages that need you, then the full recent call log.
        </p>
      </header>

      <section className="sheet">
        <div className="sheet-section sheet-section-tight">
          <div className="panel-head">
            <h2>Call mix</h2>
            <Link className="panel-link" href="/dashboard">
              Desk
            </Link>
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
            <span className="panel-note">{openFollowUps.length} open</span>
          </div>
          <AttentionList items={openFollowUps} timeZone={business.timezone} />
        </section>

        <section className="sheet-section">
          <div className="panel-head">
            <h2>Recent calls</h2>
            <span className="panel-note">{business.timezone}</span>
          </div>
          <CallsTable calls={recentCalls} timeZone={business.timezone} />
        </section>
      </section>
    </main>
  );
}
