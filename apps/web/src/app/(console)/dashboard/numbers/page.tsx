import {
  canEditBusiness,
  getAssignedNumber,
  getBusinessForTenant,
  getLaunchStatus,
} from "@ello/core";
import { GoLivePanel } from "@/components/go-live-panel";
import { NumberSetup } from "@/components/number-setup";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function NumbersPage() {
  const member = await requirePageMember();
  const [business, assigned, launch] = await Promise.all([
    getBusinessForTenant(member.ctx),
    getAssignedNumber(member.ctx),
    getLaunchStatus(member.ctx),
  ]);
  const canEdit = canEditBusiness(member.role);

  if (!business || !launch) {
    return (
      <main className="page page-read">
        <header className="page-head">
          <p className="page-eyebrow">Numbers</p>
          <h1>Numbers</h1>
          <p>No business records are available yet.</p>
        </header>
      </main>
    );
  }

  return (
    <main className="page page-read">
      <header className="page-head">
        <p className="page-eyebrow">Numbers</p>
        <h1>Phone and live status</h1>
        <p className="dashboard-sub">
          Assign a number if callers should reach this business by phone. The
          public web Line can go live without a number.
        </p>
      </header>

      <div className="sheet">
        <section className="sheet-section">
          <div className="panel-head">
            <h2>Phone number</h2>
          </div>
          <NumberSetup
            disabled={!canEdit}
            assigned={assigned}
            shopPhone={business.phone}
            usingFakeNumbers={process.env.NUMBER_PURCHASE_LIVE !== "1"}
          />
        </section>
        <section className="sheet-section">
          <div className="panel-head">
            <h2>Go live</h2>
          </div>
          <GoLivePanel disabled={!canEdit} launch={launch} />
        </section>
      </div>
    </main>
  );
}
