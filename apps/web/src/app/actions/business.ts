"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createBusinessForOwner, orgApi } from "@ello/core";
import { auth } from "@/lib/auth";

export type ActionState = { error?: string; redirectTo?: "/onboarding" };

function messageOf(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return "Unable to save.";
}

export async function createBusinessAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await createBusinessForOwner(auth, await headers(), {
      name: String(formData.get("name") ?? ""),
      timezone: String(formData.get("timezone") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      addressLine1: String(formData.get("addressLine1") ?? ""),
      city: String(formData.get("city") ?? ""),
      region: String(formData.get("region") ?? ""),
      postalCode: String(formData.get("postalCode") ?? ""),
      about: String(formData.get("about") ?? ""),
    });
  } catch (error) {
    return { error: messageOf(error) };
  }
  revalidatePath("/dashboard");
  revalidatePath("/onboarding");
  return { redirectTo: "/onboarding" };
}

export async function switchBusinessAction(formData: FormData) {
  const organizationId = String(formData.get("organizationId") ?? "");
  if (!organizationId) redirect("/dashboard");
  await orgApi(auth).setActiveOrganization({
    headers: await headers(),
    body: { organizationId },
  });
  redirect("/dashboard");
}
