import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import {
  activeOrganizationId,
  canManageMembers,
  firstOrganizationIdForUser,
  getTenantContextForUser,
  type TenantContext,
  type TenantRole,
} from "@ello/core";
import { auth } from "@/lib/auth";

export type MemberAccess = {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
  };
  organizationId: string;
  role: TenantRole;
  ctx: TenantContext;
};

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export function internalPath(
  value: string | undefined,
  fallback = "/dashboard",
) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return fallback;
  }
  return value;
}

export function signedInPath(value: string | undefined) {
  const path = internalPath(value);
  if (
    path === "/sign-in" ||
    path.startsWith("/sign-in/") ||
    path === "/sign-up" ||
    path.startsWith("/sign-up/")
  ) {
    return "/dashboard";
  }
  return path;
}

export async function redirectIfSignedIn(nextPath = "/dashboard") {
  const session = await getSession();
  if (session?.user) redirect(internalPath(nextPath));
}

export async function requireUser() {
  const session = await getSession();
  if (!session?.user) redirect("/sign-in");
  return session;
}

async function resolveOrganizationId(session: {
  user: { id: string };
}) {
  return (
    activeOrganizationId(session) ??
    (await firstOrganizationIdForUser(session.user.id))
  );
}

export async function requirePageMember(): Promise<MemberAccess> {
  const session = await requireUser();
  const organizationId = await resolveOrganizationId(session);
  if (!organizationId) redirect("/onboarding");
  const ctx = await getTenantContextForUser(session.user.id, organizationId);
  if (!ctx) redirect("/onboarding");
  return {
    user: {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      emailVerified: session.user.emailVerified,
    },
    organizationId,
    role: ctx.role,
    ctx,
  };
}

export async function requireApiMember(
  request: Request,
  permission?: "manage_members",
): Promise<MemberAccess | NextResponse> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const organizationId = await resolveOrganizationId(session);
  if (!organizationId) {
    return NextResponse.json(
      { error: "Select a business first." },
      { status: 403 },
    );
  }
  const ctx = await getTenantContextForUser(session.user.id, organizationId);
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (permission === "manage_members" && !canManageMembers(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return {
    user: {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      emailVerified: session.user.emailVerified,
    },
    organizationId,
    role: ctx.role,
    ctx,
  };
}

export function isMemberAccess(
  value: MemberAccess | NextResponse,
): value is MemberAccess {
  return !(value instanceof NextResponse);
}

export function callTenant(member: MemberAccess): TenantContext {
  return {
    businessId: member.ctx.businessId,
    userId: member.user.id,
    role: "call",
    actor: "call",
  };
}
