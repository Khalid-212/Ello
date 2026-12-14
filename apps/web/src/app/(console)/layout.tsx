import { headers } from "next/headers";
import { getOpenFollowUpNotices, orgApi } from "@ello/core";
import { AppShell } from "@/components/app-shell";
import { auth } from "@/lib/auth";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const member = await requirePageMember();
  const [organizations, notices] = await Promise.all([
    orgApi(auth).listOrganizations({
      headers: await headers(),
    }),
    getOpenFollowUpNotices(member.ctx),
  ]);
  const businesses = (organizations ?? []).map((org) => ({
    id: org.id,
    name: org.name,
  }));
  return (
    <AppShell
      businessName={
        businesses.find((business) => business.id === member.organizationId)
          ?.name ?? "Ello"
      }
      businesses={businesses}
      activeId={member.organizationId}
      role={member.role}
      user={{ name: member.user.name, email: member.user.email }}
      notifications={notices.map((item) => ({
        id: item.id,
        title: item.customer?.fullName?.trim() || "Message waiting",
        detail: item.reason,
        href: item.call?.id ? `/dashboard/calls/${item.call.id}` : "/dashboard",
      }))}
    >
      {children}
    </AppShell>
  );
}
