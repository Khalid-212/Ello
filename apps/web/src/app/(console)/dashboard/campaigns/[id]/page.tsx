import Link from "next/link";
import { notFound } from "next/navigation";
import {
  canEditBusiness,
  getCampaign,
  liveOutboundDialsEnabled,
} from "@ello/core";
import { CampaignControls } from "@/components/campaign-controls";
import { formatPhone } from "@/lib/desk";
import { requirePageMember } from "@/lib/session";

export const instant = false;

function statusTag(status: string) {
  if (status === "COMPLETED") return "tag tag-booked";
  if (status === "OPTED_OUT" || status === "FAILED") return "tag tag-fail";
  if (status === "CALLING" || status === "SKIPPED") return "tag tag-warn";
  return "tag tag-muted";
}

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const member = await requirePageMember();
  const campaign = await getCampaign(member.ctx, id);
  if (!campaign) notFound();
  const canEdit = canEditBusiness(member.role);

  return (
    <main className="page">
      <header className="page-head">
        <p className="page-eyebrow">Campaign</p>
        <h1>{campaign.name}</h1>
        <p className="dashboard-sub">
          {campaign.status} · {campaign.windowStartHour}:00–{campaign.windowEndHour}:00
          {campaign.fromNumber ? ` · ${formatPhone(campaign.fromNumber.e164)}` : ""}
          {" · "}
          <Link href="/dashboard/campaigns">All campaigns</Link>
        </p>
      </header>

      <section className="sheet">
        <section className="metric-row" aria-label="Campaign progress">
          <article className="metric">
            <span>Can call</span>
            <strong>{campaign.counts.pending}</strong>
          </article>
          <article className="metric">
            <span>Called</span>
            <strong>{campaign.counts.completed}</strong>
          </article>
          <article className="metric">
            <span>Skipped</span>
            <strong>{campaign.counts.skipped}</strong>
          </article>
          <article className="metric">
            <span>Opted out</span>
            <strong>{campaign.counts.optedOut}</strong>
          </article>
        </section>

        <section className="sheet-section">
          <div className="panel-head">
            <h2>Offer</h2>
          </div>
          <p>{campaign.offerText}</p>
          {campaign.script ? <p className="dashboard-sub">{campaign.script}</p> : null}
          {canEdit ? (
            <CampaignControls
              campaignId={campaign.id}
              liveDialsEnabled={liveOutboundDialsEnabled()}
            />
          ) : (
            <p className="timing-hint">Only an owner or admin can run this campaign.</p>
          )}
        </section>

        <section className="sheet-section">
          <div className="panel-head">
            <h2>Contacts</h2>
            <span className="panel-note">{campaign.counts.total}</span>
          </div>
          {campaign.contacts.length === 0 ? (
            <p className="dash-empty">No contacts on this campaign.</p>
          ) : (
            <div className="table-wrap">
              <table className="desk-table">
                <thead>
                  <tr>
                    <th>Contact</th>
                    <th>Status</th>
                    <th>Attempts</th>
                    <th>Last outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {campaign.contacts.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <span className="cell-who">
                          <strong>{row.contact.fullName?.trim() || "—"}</strong>
                          <span className="nowrap">{formatPhone(row.contact.phoneE164)}</span>
                        </span>
                      </td>
                      <td>
                        <span className={statusTag(row.status)}>
                          {row.status.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="desk-when">{row.attemptCount}</td>
                      <td>{row.lastOutcome ?? "—"}</td>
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
