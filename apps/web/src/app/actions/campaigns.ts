"use server";

import { revalidatePath } from "next/cache";
import {
  createCampaign,
  createLiveOutboundDialer,
  prepareCampaign,
  startCampaign,
} from "@ello/core";
import { requirePageMember } from "@/lib/session";

export type CampaignActionState = {
  error?: string;
  campaignId?: string;
  message?: string;
};

function refresh(campaignId?: string) {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/campaigns");
  if (campaignId) revalidatePath(`/dashboard/campaigns/${campaignId}`);
}

export async function createCampaignAction(input: {
  name: string;
  offerText: string;
  script: string;
  fromNumberId: string;
  tag: string;
  consentOnly: boolean;
  windowStartHour: number;
  windowEndHour: number;
  maxAttempts: number;
  concurrency: number;
}): Promise<CampaignActionState> {
  try {
    const member = await requirePageMember();
    const result = await createCampaign(member.ctx, {
      name: input.name,
      offerText: input.offerText,
      script: input.script,
      fromNumberId: input.fromNumberId || null,
      windowStartHour: input.windowStartHour,
      windowEndHour: input.windowEndHour,
      maxAttempts: input.maxAttempts,
      concurrency: input.concurrency,
      segment: {
        tag: input.tag,
        consentOnly: input.consentOnly,
      },
    });
    if (!result.ok) return { error: result.error };
    refresh(result.campaignId);
    return { campaignId: result.campaignId };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Could not create the campaign.",
    };
  }
}

export async function prepareCampaignAction(
  campaignId: string,
): Promise<CampaignActionState> {
  try {
    const member = await requirePageMember();
    const result = await prepareCampaign(member.ctx, campaignId);
    if (!result.ok) return { error: result.error };
    refresh(campaignId);
    return {
      message: `${result.eligible} can be called, ${result.skipped} skipped, ${result.waitingForHours} waiting for calling hours.`,
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Could not check this campaign.",
    };
  }
}

export async function startCampaignAction(
  campaignId: string,
): Promise<CampaignActionState> {
  try {
    const member = await requirePageMember();
    const result = await startCampaign(member.ctx, campaignId, {
      dialer: createLiveOutboundDialer(),
    });
    refresh(campaignId);
    if (!result.ok) return { error: result.error };
    return {
      message: `Dialed ${result.dialed}. ${result.voicemails} went to voicemail.`,
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Could not start this campaign.",
    };
  }
}
