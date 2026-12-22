import {
  RETELL_DEFAULT_INTERRUPTION,
  RETELL_DEFAULT_RESPONSIVENESS,
  US_TIMEZONES,
  canEditBusiness,
  currentAgentConfig,
  getBusinessForTenant,
  listOfferingsForTenant,
  splitOfferingsForMenu,
} from "@ello/core";
import { BookingSettingsForm } from "@/components/booking-settings-form";
import { BusinessProfileForm } from "@/components/business-profile-form";
import { HoursForm } from "@/components/hours-form";
import { MenuSettingsForm } from "@/components/menu-settings-form";
import { OfferingsEditor } from "@/components/offerings-editor";
import { TimingSettings } from "@/components/timing-settings";
import { VoicePicker } from "@/components/voice-picker";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function SettingsPage() {
  const member = await requirePageMember();
  const business = await getBusinessForTenant(member.ctx);
  const offerings = await listOfferingsForTenant(member.ctx);
  const grouped = business
    ? splitOfferingsForMenu(offerings, business.menuEnabled)
    : { offerings, menu: [] };
  const agent = business ? currentAgentConfig(business) : null;
  const canEdit = canEditBusiness(member.role);

  if (!business) {
    return (
      <main className="page page-read">
        <header className="page-head">
          <p className="page-eyebrow">Settings</p>
          <h1>Settings</h1>
          <p>No business records are available yet.</p>
        </header>
      </main>
    );
  }

  return (
    <main className="page page-read">
      <header className="page-head">
        <p className="page-eyebrow">Settings</p>
        <h1>Business settings</h1>
        <p className="dashboard-sub">
          Callers hear the details, hours, offerings, and prices saved here.
          Voice and timing stay on this page too.
        </p>
      </header>

      <section className="stack">
        <article className="panel" id="location">
          <div className="panel-head">
            <h2>Business and location</h2>
          </div>
          <BusinessProfileForm
            disabled={!canEdit}
            timezones={US_TIMEZONES}
            business={business}
          />
        </article>

        <article className="panel" id="hours">
          <div className="panel-head">
            <h2>Opening hours</h2>
          </div>
          <HoursForm disabled={!canEdit} hours={business.openingHours} />
        </article>

        <article className="panel" id="menu-setting">
          <div className="panel-head">
            <h2>Menu</h2>
          </div>
          <MenuSettingsForm
            disabled={!canEdit}
            menuEnabled={business.menuEnabled}
          />
        </article>

        <article className="panel" id="offerings">
          <div className="panel-head">
            <h2>Offerings and prices</h2>
          </div>
          <OfferingsEditor
            disabled={!canEdit}
            offerings={grouped.offerings}
            variant={business.menuEnabled ? "bookable" : "all"}
          />
        </article>

        {business.menuEnabled ? (
          <article className="panel" id="menu">
            <div className="panel-head">
              <h2>Menu items</h2>
            </div>
            <OfferingsEditor
              disabled={!canEdit}
              offerings={grouped.menu}
              variant="menu"
            />
          </article>
        ) : null}

        <article className="panel" id="booking">
          <div className="panel-head">
            <h2>Booking settings</h2>
          </div>
          <BookingSettingsForm
            disabled={!canEdit}
            settings={{
              slotIntervalMinutes: business.slotIntervalMinutes,
              leadTimeMinutes: business.leadTimeMinutes,
              maxDaysAhead: business.maxDaysAhead,
              concurrentCapacity: business.concurrentCapacity,
            }}
          />
        </article>

        <article className="panel">
          <div className="panel-head">
            <h2>Voice</h2>
          </div>
          <VoicePicker disabled={!canEdit} />
        </article>

        <article className="panel">
          <div className="panel-head">
            <h2>Timing & responsiveness</h2>
          </div>
          <TimingSettings
            initialResponsiveness={agent?.retellResponsiveness ?? null}
            initialInterruption={agent?.retellInterruptionSensitivity ?? null}
            defaultResponsiveness={RETELL_DEFAULT_RESPONSIVENESS}
            defaultInterruption={RETELL_DEFAULT_INTERRUPTION}
            disabled={!canEdit}
          />
        </article>
      </section>
    </main>
  );
}
