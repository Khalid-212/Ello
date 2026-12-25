import {
  activeDisclosure,
  DEFAULT_DISCLOSURE,
  RETELL_DEFAULT_INTERRUPTION,
  RETELL_DEFAULT_RESPONSIVENESS,
  US_TIMEZONES,
  canEditBusiness,
  currentAgentConfig,
  getBusinessForTenant,
  listOfferingsForTenant,
  spokenGreeting,
  splitOfferingsForMenu,
} from "@ello/core";
import { AgentGuideForm } from "@/components/agent-guide-form";
import { BookingSettingsForm } from "@/components/booking-settings-form";
import { BusinessProfileForm } from "@/components/business-profile-form";
import { HoursForm } from "@/components/hours-form";
import { MenuSettingsForm } from "@/components/menu-settings-form";
import { OfferingsEditor } from "@/components/offerings-editor";
import { SettingsTabs } from "@/components/settings-tabs";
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
          Callers hear the details, hours, offerings, greeting, and guide saved
          here. Voice and timing stay on this page too.
        </p>
      </header>

      <SettingsTabs
        tabs={[
          {
            id: "location",
            label: "Business",
            hashes: ["location"],
            content: (
              <div id="location">
                <div className="panel-head">
                  <h2>Business and location</h2>
                </div>
                <p className="settings-lead">
                  Name, contact, and address the agent uses on calls.
                </p>
                <BusinessProfileForm
                  disabled={!canEdit}
                  timezones={US_TIMEZONES}
                  business={business}
                />
              </div>
            ),
          },
          {
            id: "hours",
            label: "Hours",
            hashes: ["hours"],
            content: (
              <div id="hours">
                <div className="panel-head">
                  <h2>Opening hours</h2>
                </div>
                <p className="settings-lead">
                  Weekly hours callers hear when they ask if you are open.
                </p>
                <HoursForm disabled={!canEdit} hours={business.openingHours} />
              </div>
            ),
          },
          {
            id: "offerings",
            label: "Catalog",
            hashes: ["offerings", "menu", "menu-setting"],
            content: (
              <>
                <div className="panel-head">
                  <h2>Catalog</h2>
                </div>
                <p className="settings-lead">
                  Services, prices, and menu items callers can ask about.
                </p>

                <div className="settings-block" id="menu-setting">
                  <h3>Menu</h3>
                  <MenuSettingsForm
                    disabled={!canEdit}
                    menuEnabled={business.menuEnabled}
                  />
                </div>

                <div className="settings-block" id="offerings">
                  <h3>Offerings and prices</h3>
                  <OfferingsEditor
                    disabled={!canEdit}
                    offerings={grouped.offerings}
                    variant={business.menuEnabled ? "bookable" : "all"}
                    collapseAdd
                  />
                </div>

                {business.menuEnabled ? (
                  <div className="settings-block" id="menu">
                    <h3>Menu items</h3>
                    <OfferingsEditor
                      disabled={!canEdit}
                      offerings={grouped.menu}
                      variant="menu"
                      collapseAdd
                    />
                  </div>
                ) : null}
              </>
            ),
          },
          {
            id: "booking",
            label: "Booking",
            hashes: ["booking"],
            content: (
              <div id="booking">
                <div className="panel-head">
                  <h2>Booking settings</h2>
                </div>
                <p className="settings-lead">
                  How far ahead callers can book, and how long each slot is.
                </p>
                <BookingSettingsForm
                  disabled={!canEdit}
                  settings={{
                    slotIntervalMinutes: business.slotIntervalMinutes,
                    leadTimeMinutes: business.leadTimeMinutes,
                    maxDaysAhead: business.maxDaysAhead,
                    concurrentCapacity: business.concurrentCapacity,
                  }}
                />
              </div>
            ),
          },
          {
            id: "agent",
            label: "Agent",
            hashes: ["agent", "greeting", "guide"],
            content: (
              <div id="agent">
                <div className="panel-head">
                  <h2>Greeting and guide</h2>
                </div>
                <p className="settings-lead">
                  What callers hear first, whether the line discloses that it
                  uses an AI assistant, and extra facts the agent can use.
                </p>
                <AgentGuideForm
                  disabled={!canEdit}
                  greeting={spokenGreeting(business.name, agent?.greeting)}
                  disclosureEnabled={Boolean(activeDisclosure(agent?.disclosure))}
                  knowledge={agent?.knowledge ?? ""}
                  disclosureLine={DEFAULT_DISCLOSURE}
                />
              </div>
            ),
          },
          {
            id: "line",
            label: "Line",
            hashes: ["line"],
            content: (
              <div id="line">
                <div className="panel-head">
                  <h2>Line</h2>
                </div>
                <p className="settings-lead">
                  Voice and timing for the agent that answers the phone.
                </p>
                <div className="settings-block">
                  <h3>Voice</h3>
                  <VoicePicker disabled={!canEdit} />
                </div>
                <div className="settings-block">
                  <h3>Timing and responsiveness</h3>
                  <TimingSettings
                    initialResponsiveness={agent?.retellResponsiveness ?? null}
                    initialInterruption={
                      agent?.retellInterruptionSensitivity ?? null
                    }
                    defaultResponsiveness={RETELL_DEFAULT_RESPONSIVENESS}
                    defaultInterruption={RETELL_DEFAULT_INTERRUPTION}
                    disabled={!canEdit}
                  />
                </div>
              </div>
            ),
          },
        ]}
      />
    </main>
  );
}
