"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  activeOrganizationId,
  canManageMembers,
  getTenantContextForUser,
  isInviteRole,
  toAuthInviteRole,
} from "@ello/core";
import { orgApi } from "@ello/core";
import { auth } from "@/lib/auth";

export type TeamActionState = { error?: string; ok?: string };

function messageOf(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return "Unable to update the team.";
}

async function requireManager() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect("/sign-in");
  const organizationId = activeOrganizationId(session);
  if (!organizationId) redirect("/onboarding");
  const ctx = await getTenantContextForUser(session.user.id, organizationId);
  if (!ctx) redirect("/onboarding");
  if (!canManageMembers(ctx.role)) {
    throw new Error("Only owners and admins can manage the team.");
  }
  return { session, organizationId, ctx };
}

export async function inviteMemberAction(
  _prev: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  try {
    const { organizationId } = await requireManager();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const role = String(formData.get("role") ?? "staff");
    if (!email) return { error: "Email is required." };
    if (!isInviteRole(role)) return { error: "Role must be admin or staff." };
    await orgApi(auth).createInvitation({
      headers: await headers(),
      body: {
        email,
        role: toAuthInviteRole(role),
        organizationId,
      },
    });
    return { ok: `Invite sent to ${email}.` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function removeMemberAction(formData: FormData) {
  try {
    const { organizationId } = await requireManager();
    const memberIdOrEmail = String(formData.get("memberIdOrEmail") ?? "");
    if (!memberIdOrEmail) return;
    await orgApi(auth).removeMember({
      headers: await headers(),
      body: { memberIdOrEmail, organizationId },
    });
  } catch (error) {
    throw new Error(messageOf(error));
  }
  redirect("/dashboard/team");
}

export async function updateMemberRoleAction(formData: FormData) {
  try {
    const { organizationId } = await requireManager();
    const memberId = String(formData.get("memberId") ?? "");
    const role = String(formData.get("role") ?? "");
    if (!memberId || !isInviteRole(role)) return;
    await orgApi(auth).updateMemberRole({
      headers: await headers(),
      body: {
        memberId,
        role: toAuthInviteRole(role),
        organizationId,
      },
    });
  } catch (error) {
    throw new Error(messageOf(error));
  }
  redirect("/dashboard/team");
}
