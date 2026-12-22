import { getBusinessForTenant, publicLineShare, retellSettings } from "@ello/core";
import { CallLine } from "@/components/call-line";
import {
  CopyPublicLine,
  PublicLineNotReady,
} from "@/components/copy-public-line";
import { VoiceCall } from "@/components/voice-call";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function ReceptionistPage() {
  const member = await requirePageMember();
  const business = await getBusinessForTenant(member.ctx);
  const businessName = business?.name ?? "Ello";
  const share = business
    ? publicLineShare({ slug: business.slug, status: business.status })
    : { ready: false as const };

  return (
    <div className="line-page">
      {share.ready ? <CopyPublicLine url={share.url} /> : <PublicLineNotReady />}
      {retellSettings() ? (
        <CallLine businessName={businessName} />
      ) : (
        <VoiceCall businessName={businessName} />
      )}
    </div>
  );
}
