import {
  formatOfferingPrice,
  formatOpeningHours,
  getStaffDashboard,
} from "@ello/core";
import { BookingsTable } from "@/components/desk-sections";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function BookingsPage() {
  const member = await requirePageMember();
  const dashboard = await getStaffDashboard(member.ctx);

  if (!dashboard) {
    return (
      <main className="page">
        <header className="page-head">
          <p className="page-eyebrow">Bookings</p>
          <h1>Bookings</h1>
          <p>No business records are available yet.</p>
        </header>
      </main>
    );
  }

  const { business, appointments } = dashboard;

  return (
    <main className="page">
      <header className="page-head">
        <p className="page-eyebrow">Bookings</p>
        <h1>Bookings</h1>
        <p className="dashboard-sub">
          Diary for {business.name} · {business.timezone}
        </p>
      </header>

      <section className="sheet">
        <section className="sheet-section">
          <div className="panel-head">
            <h2>Diary</h2>
            <span className="panel-note">Confirmed and pending</span>
          </div>
          <BookingsTable
            appointments={appointments}
            timeZone={business.timezone}
          />
        </section>
      </section>

      <section className="sheet sheet-split">
        <section className="sheet-section">
          <div className="panel-head">
            <h2>Offerings</h2>
            <span className="panel-note">{business.services.length} active</span>
          </div>
          <ul className="service-list">
            {business.services.map((service) => (
              <li key={service.id}>
                <div>
                  <strong>{service.name}</strong>
                  <p>{service.description}</p>
                </div>
                <span>
                  {service.kind === "BOOKABLE" && service.durationMinutes != null
                    ? `${service.durationMinutes} min · `
                    : "Info · "}
                  {formatOfferingPrice(
                    service.priceKind,
                    service.priceCents,
                    business.currency,
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="sheet-section">
          <div className="panel-head">
            <h2>Hours</h2>
            <span className="panel-note">{business.timezone}</span>
          </div>
          <ul className="hours-list">
            {formatOpeningHours(business.openingHours).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      </section>
    </main>
  );
}