import { getBusinessForTenant, retellSettings } from "@ello/core";
import { CallLine } from "@/components/call-line";
import { VoiceCall } from "@/components/voice-call";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function ReceptionistPage() {
  const member = await requirePageMember();
  const business = await getBusinessForTenant(member.ctx);
  const businessName = business?.name ?? "Ello";
  return retellSettings() ? (
    <CallLine businessName={businessName} />
  ) : (
    <VoiceCall businessName={businessName} />
  );
}
