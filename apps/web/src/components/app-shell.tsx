import { AppSidebar, type NotifyItem, type SetupNotice } from "@/components/app-sidebar";

export type { NotifyItem, SetupNotice };

export function AppShell({
  businessName,
  businesses,
  activeId,
  role,
  user,
  notifications = [],
  setup = null,
  children,
}: {
  businessName: string;
  businesses: Array<{ id: string; name: string }>;
  activeId: string;
  role: string;
  user: { name: string; email: string };
  notifications?: NotifyItem[];
  setup?: SetupNotice | null;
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
        setup={setup}
      />
      <div className="app-main">{children}</div>
    </div>
  );
}
