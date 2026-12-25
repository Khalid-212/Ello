"use server";

import { revalidatePath } from "next/cache";
import {
  assignAvailableNumber,
  goLive,
  releaseAssignedNumber,
  saveNumberForwarding,
  searchAvailableNumbers,
  takeOffline,
} from "@ello/core";
import { requirePageMember } from "@/lib/session";

export type LaunchActionState = {
  error?: string;
  saved?: string;
  areaCode?: string;
  numbers?: Array<{
    e164: string;
    providerNumberId: string;
    locality?: string;
    region?: string;
  }>;
};

function messageOf(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return "Unable to save.";
}

function refreshLaunch() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/numbers");
  revalidatePath("/dashboard/settings");
  revalidatePath("/onboarding");
  revalidatePath("/receptionist");
}

export async function searchNumbersAction(
  _prev: LaunchActionState,
  formData: FormData,
): Promise<LaunchActionState> {
  const areaCode = String(formData.get("areaCode") ?? "");
  try {
    const member = await requirePageMember();
    const numbers = await searchAvailableNumbers(member.ctx, areaCode);
    if (numbers.length === 0) {
      return {
        areaCode,
        numbers: [],
        error: "No numbers are available for that area code.",
      };
    }
    return { areaCode, numbers };
  } catch (error) {
    return { areaCode, error: messageOf(error) };
  }
}

export async function assignNumberAction(
  _prev: LaunchActionState,
  formData: FormData,
): Promise<LaunchActionState> {
  try {
    const member = await requirePageMember();
    await assignAvailableNumber(member.ctx, {
      areaCode: String(formData.get("areaCode") ?? ""),
      providerNumberId: String(formData.get("providerNumberId") ?? ""),
    });
    refreshLaunch();
    return { saved: "Number assigned." };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function saveForwardingAction(
  _prev: LaunchActionState,
  formData: FormData,
): Promise<LaunchActionState> {
  try {
    const member = await requirePageMember();
    await saveNumberForwarding(
      member.ctx,
      String(formData.get("shopPhone") ?? ""),
    );
    refreshLaunch();
    return { saved: "Forwarding saved." };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function releaseNumberAction(
  _prev: LaunchActionState,
  formData: FormData,
): Promise<LaunchActionState> {
  try {
    const member = await requirePageMember();
    await releaseAssignedNumber(
      member.ctx,
      formData.get("confirm") === "on",
    );
    refreshLaunch();
    return { saved: "Number released." };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function goLiveAction(
  prev: LaunchActionState,
  formData: FormData,
): Promise<LaunchActionState> {
  void prev;
  void formData;
  try {
    const member = await requirePageMember();
    await goLive(member.ctx);
    refreshLaunch();
    return { saved: "This business is live." };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function takeOfflineAction(
  prev: LaunchActionState,
  formData: FormData,
): Promise<LaunchActionState> {
  void prev;
  void formData;
  try {
    const member = await requirePageMember();
    await takeOffline(member.ctx);
    refreshLaunch();
    return { saved: "This business is offline." };
  } catch (error) {
    return { error: messageOf(error) };
  }
}
