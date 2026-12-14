import { prisma } from "@ello/db";
import { mapAuthRole } from "./roles";
import type { TenantContext } from "./tenancy";

export async function firstOrganizationIdForUser(userId: string) {
  if (!userId) return null;
  const member = await prisma.member.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: { organizationId: true },
  });
  return member?.organizationId ?? null;
}

export async function getTenantContextForUser(
  userId: string,
  organizationId: string | null | undefined,
): Promise<TenantContext | null> {
  if (!userId || !organizationId) return null;

  const member = await prisma.member.findFirst({
    where: { userId, organizationId },
    select: { role: true, organizationId: true },
  });
  if (!member) return null;

  const business = await prisma.business.findUnique({
    where: { id: organizationId },
    select: { id: true },
  });
  if (!business) return null;

  return {
    businessId: organizationId,
    userId,
    role: mapAuthRole(member.role),
    actor: "user",
  };
}

export async function listTeam(organizationId: string) {
  const [members, invitations] = await Promise.all([
    prisma.member.findMany({
      where: { organizationId },
      include: {
        user: {
          select: { id: true, name: true, email: true, emailVerified: true },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.invitation.findMany({
      where: { organizationId, status: "pending" },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return {
    members: members.map((member) => ({
      id: member.id,
      role: mapAuthRole(member.role),
      authRole: member.role,
      createdAt: member.createdAt,
      user: member.user,
    })),
    invitations,
  };
}

export async function countOwners(organizationId: string) {
  const members = await prisma.member.findMany({
    where: { organizationId },
    select: { role: true },
  });
  return members.filter((member) =>
    member.role.split(",").some((part) => part.trim() === "owner"),
  ).length;
}

export function slugifyBusinessName(name: string) {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || "business";
}

export async function allocateBusinessSlug(name: string) {
  const base = slugifyBusinessName(name);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix = Math.random().toString(36).slice(2, 6);
    const slug = attempt === 0 ? base : `${base}-${suffix}`;
    const [org, business] = await Promise.all([
      prisma.organization.findUnique({ where: { slug }, select: { id: true } }),
      prisma.business.findUnique({ where: { slug }, select: { id: true } }),
    ]);
    if (!org && !business) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}
