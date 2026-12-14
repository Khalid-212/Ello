import {
  RETELL_DEFAULT_INTERRUPTION,
  RETELL_DEFAULT_RESPONSIVENESS,
  currentAgentConfig,
  getBusinessForTenant,
} from "@ello/core";
import { TimingSettings } from "@/components/timing-settings";
import { VoicePicker } from "@/components/voice-picker";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function SettingsPage() {
  const member = await requirePageMember();
  const business = await getBusinessForTenant(member.ctx);
  const agent = business ? currentAgentConfig(business) : null;

  return (
    <main className="page page-read">
      <header className="page-head">
        <p className="page-eyebrow">Settings</p>
        <h1>Line settings</h1>
        <p className="dashboard-sub">
          Tune how quickly Ello answers and how easily you can interrupt. Voice
          changes apply on the next call.
        </p>
      </header>

      <section className="stack">
        <article className="panel">
          <div className="panel-head">
            <h2>Voice</h2>
          </div>
          <VoicePicker />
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
          />
        </article>
      </section>
    </main>
  );
}
