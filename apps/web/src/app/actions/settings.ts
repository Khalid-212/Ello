"use server";

import { revalidatePath } from "next/cache";
import {
  saveAgentGuide,
  saveBookingSettings,
  saveOffering,
  saveOpeningHours,
  setMenuEnabled,
  setOfferingActive,
  updateBusinessProfile,
} from "@ello/core";
import { requirePageMember } from "@/lib/session";

export type SettingsActionState = { error?: string; saved?: string };

function messageOf(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return "Unable to save.";
}

function refreshSettings() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/bookings");
  revalidatePath("/onboarding");
}

export async function updateBusinessProfileAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  try {
    const member = await requirePageMember();
    await updateBusinessProfile(member.ctx, {
      name: String(formData.get("name") ?? ""),
      timezone: String(formData.get("timezone") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      email: String(formData.get("email") ?? ""),
      about: String(formData.get("about") ?? ""),
      addressLine1: String(formData.get("addressLine1") ?? ""),
      addressLine2: String(formData.get("addressLine2") ?? ""),
      city: String(formData.get("city") ?? ""),
      region: String(formData.get("region") ?? ""),
      postalCode: String(formData.get("postalCode") ?? ""),
    });
    refreshSettings();
    return { saved: "Business details saved." };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function saveOpeningHoursAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  try {
    const member = await requirePageMember();
    const days = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => {
      const closed = formData.get(`closed-${dayOfWeek}`) === "on";
      return {
        dayOfWeek,
        closed,
        openTime: String(formData.get(`open-${dayOfWeek}`) ?? ""),
        closeTime: String(formData.get(`close-${dayOfWeek}`) ?? ""),
      };
    });
    await saveOpeningHours(member.ctx, days);
    refreshSettings();
    return { saved: "Opening hours saved." };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function saveOfferingAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  try {
    const member = await requirePageMember();
    await saveOffering(member.ctx, {
      id: String(formData.get("id") ?? "") || undefined,
      name: String(formData.get("name") ?? ""),
      description: String(formData.get("description") ?? ""),
      kind: String(formData.get("kind") ?? ""),
      priceKind: String(formData.get("priceKind") ?? ""),
      priceDollars: String(formData.get("priceDollars") ?? ""),
      durationMinutes: String(formData.get("durationMinutes") ?? ""),
      active: formData.get("active") !== "off",
    });
    refreshSettings();
    return { saved: "Offering saved." };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function setOfferingActiveAction(formData: FormData) {
  const member = await requirePageMember();
  await setOfferingActive(
    member.ctx,
    String(formData.get("id") ?? ""),
    String(formData.get("active") ?? "") === "true",
  );
  refreshSettings();
}

export async function setMenuEnabledAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  try {
    const member = await requirePageMember();
    await setMenuEnabled(member.ctx, formData.get("menuEnabled") === "on");
    refreshSettings();
    return { saved: "Menu setting saved." };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function saveAgentGuideAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  try {
    const member = await requirePageMember();
    await saveAgentGuide(member.ctx, {
      greeting: String(formData.get("greeting") ?? ""),
      disclosureEnabled: formData.get("disclosureEnabled") === "on",
      knowledge: String(formData.get("knowledge") ?? ""),
    });
    refreshSettings();
    revalidatePath("/receptionist");
    return { saved: "Greeting and guide saved." };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function saveBookingSettingsAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  try {
    const member = await requirePageMember();
    await saveBookingSettings(member.ctx, {
      slotIntervalMinutes: Number(formData.get("slotIntervalMinutes")),
      leadTimeMinutes: Number(formData.get("leadTimeMinutes")),
      maxDaysAhead: Number(formData.get("maxDaysAhead")),
      concurrentCapacity: Number(formData.get("concurrentCapacity")),
    });
    refreshSettings();
    return { saved: "Booking settings saved." };
  } catch (error) {
    return { error: messageOf(error) };
  }
}
