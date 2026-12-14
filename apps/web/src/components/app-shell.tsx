import { AppSidebar, type NotifyItem } from "@/components/app-sidebar";

export type { NotifyItem };

export function AppShell({
  businessName,
  businesses,
  activeId,
  role,
  user,
  notifications = [],
  children,
}: {
  businessName: string;
  businesses: Array<{ id: string; name: string }>;
  activeId: string;
  role: string;
  user: { name: string; email: string };
  notifications?: NotifyItem[];
  children: React.ReactNode;
}) {
  return (
    <div className="app-shell">
      <AppSidebar
        businessName={businessName}
        businesses={businesses}
        activeId={activeId}
        role={role}
        user={user}
        notifications={notifications}
      />
      <div className="app-main">{children}</div>
    </div>
  );
}
