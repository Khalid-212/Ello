import Link from "next/link";
import { canEditBusiness, listCampaignPhoneNumbers, listCampaigns } from "@ello/core";
import { CampaignForm } from "@/components/campaign-form";
import { formatPhone } from "@/lib/desk";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function CampaignsPage() {
  const member = await requirePageMember();
  const [campaigns, numbers] = await Promise.all([
    listCampaigns(member.ctx),
    listCampaignPhoneNumbers(member.ctx),
  ]);
  const canEdit = canEditBusiness(member.role);

  return (
    <main className="page">
      <header className="page-head">
        <p className="page-eyebrow">Campaigns</p>
        <h1>Campaigns</h1>
        <p className="dashboard-sub">
          Call contacts who already agreed to hear from you. No consent, no call.
          Live dialing stays off until you approve it.
        </p>
      </header>

      <section className="sheet">
        {canEdit ? (
          <section className="sheet-section">
            <div className="panel-head">
              <h2>New campaign</h2>
            </div>
            <CampaignForm
              numbers={numbers.map((number) => ({
                id: number.id,
                label: formatPhone(number.e164),
              }))}
            />
          </section>
        ) : null}

        <section className="sheet-section">
          <div className="panel-head">
            <h2>Campaigns</h2>
            <span className="panel-note">{campaigns.length} on file</span>
          </div>
          {campaigns.length === 0 ? (
            <p className="dash-empty">
              No campaigns yet. Import contacts, then write an offer above.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="desk-table">
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Status</th>
                    <th>Called</th>
                    <th>Skipped</th>
                    <th>Opted out</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((campaign) => (
                    <tr key={campaign.id}>
                      <td>
                        <Link href={`/dashboard/campaigns/${campaign.id}`}>
                          {campaign.name}
                        </Link>
                      </td>
                      <td>{campaign.status}</td>
                      <td className="desk-when">{campaign.counts.completed}</td>
                      <td className="desk-when">{campaign.counts.skipped}</td>
                      <td className="desk-when">{campaign.counts.optedOut}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
