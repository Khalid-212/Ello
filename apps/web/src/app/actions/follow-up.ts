"use server";

import { revalidatePath } from "next/cache";
import { markFollowUpDone } from "@ello/core";
import { requirePageMember } from "@/lib/session";

export async function markFollowUpDoneAction(formData: FormData) {
  const member = await requirePageMember();
  const followUpId = String(formData.get("followUpId") ?? "");
  const callId = String(formData.get("callId") ?? "");
  if (!followUpId) return;

  await markFollowUpDone(member.ctx, followUpId);
  revalidatePath("/dashboard");
  if (callId) revalidatePath(`/dashboard/calls/${callId}`);
}
