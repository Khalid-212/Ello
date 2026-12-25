"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { switchBusinessAction } from "@/app/actions/business";
import { SignOutButton } from "@/components/auth-forms";
import { BellIcon, LogoutIcon, SidebarNav } from "@/components/sidebar-nav";

const STORAGE_KEY = "ello-sidebar";
const sidebarListeners = new Set<() => void>();

function emitSidebar() {
  for (const listener of sidebarListeners) listener();
}

function subscribeSidebar(listener: () => void) {
  sidebarListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    sidebarListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function sidebarCollapsed() {
  return window.localStorage.getItem(STORAGE_KEY) === "collapsed";
}

function sidebarCollapsedOnServer() {
  return false;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`;
  return letters.toUpperCase() || "?";
}

function CollapseIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="1.75" y="2.25" width="12.5" height="11.5" rx="1.5" stroke="currentColor" />
      <path d="M6.15 2.25v11.5" stroke="currentColor" />
    </svg>
  );
}

export type NotifyItem = {
  id: string;
  title: string;
  detail: string;
  href?: string;
};

export type SetupNotice = {
  missing: Array<{ id: string; label: string; href: string; hint?: string }>;
  done: number;
  total: number;
};

export function AppSidebar({
  businessName,
  businesses,
  activeId,
  role,
  user,
  notifications = [],
  setup = null,
}: {
  businessName: string;
  businesses: Array<{ id: string; name: string }>;
  activeId: string;
  role: string;
  user: { name: string; email: string };
  notifications?: NotifyItem[];
  setup?: SetupNotice | null;
}) {
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    sidebarCollapsed,
    sidebarCollapsedOnServer,
  );

  function toggle() {
    const next = !sidebarCollapsed();
    window.localStorage.setItem(STORAGE_KEY, next ? "collapsed" : "open");
    emitSidebar();
  }

  return (
    <aside className="app-sidebar" data-collapsed={collapsed ? "true" : "false"}>
      <div className="sidebar-top">
        <div className="sidebar-brand-row">
          <Link className="brand brand-light" href="/dashboard">
            <span className="brand-mark" aria-hidden="true" />
            <span className="brand-word">Ello</span>
          </Link>
          <button
            className="sidebar-collapse"
            type="button"
            aria-expanded={!collapsed}
            aria-controls="workspace-nav"
            onClick={toggle}
          >
            <CollapseIcon />
            <span className="sidebar-label">
              {collapsed ? "Expand sidebar" : "Collapse sidebar"}
            </span>
          </button>
        </div>
        {businesses.length > 1 ? (
          <form className="sidebar-switch" action={switchBusinessAction}>
            <label className="field compact">
              <span className="sr-only">Active business</span>
              <select name="organizationId" defaultValue={activeId}>
                {businesses.map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn-tiny" type="submit">
              Switch
            </button>
          </form>
        ) : (
          <p className="sidebar-biz" title={businessName}>
            {businessName}
          </p>
        )}
      </div>
      <SidebarNav collapsed={collapsed} />
      <div className="sidebar-foot">
        {setup && setup.missing.length > 0 ? (
          <details className="sidebar-setup">
            <summary title={collapsed ? "Finish setup" : undefined}>
              <span className="sidebar-label">Finish setup</span>
              <em className="notify-count">
                {setup.done}/{setup.total}
              </em>
            </summary>
            <div className="sidebar-notify-panel">
              <p>
                {setup.done} of {setup.total} setup steps are done.
              </p>
              <ul className="notify-list">
                {setup.missing.map((step) => (
                  <li key={step.id}>
                    <Link href={step.href}>
                      <strong>{step.label}</strong>
                      <span>
                        {step.hint ?? "Add this so callers get the right answer."}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        ) : null}
        <details className="sidebar-notify">
          <summary title={collapsed ? "Notifications" : undefined}>
            <BellIcon />
            <span className="sidebar-label">Notifications</span>
            {notifications.length > 0 ? (
              <em className="notify-count">{notifications.length}</em>
            ) : null}
          </summary>
          <div className="sidebar-notify-panel" role="status">
            {notifications.length === 0 ? (
              <p>You&apos;re all caught up.</p>
            ) : (
              <ul className="notify-list">
                {notifications.map((item) => (
                  <li key={item.id}>
                    {item.href ? (
                      <Link href={item.href}>
                        <strong>{item.title}</strong>
                        <span>{item.detail}</span>
                      </Link>
                    ) : (
                      <>
                        <strong>{item.title}</strong>
                        <span>{item.detail}</span>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </details>
        <div className="sidebar-user">
          <span className="sidebar-avatar" aria-hidden="true">
            {initials(user.name)}
          </span>
          <span className="sidebar-user-meta">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </span>
          <span className="role-pill">{role}</span>
        </div>
        <SignOutButton
          className="sidebar-logout"
          title={collapsed ? "Sign out" : undefined}
        >
          <LogoutIcon />
          <span className="sidebar-label">Sign out</span>
        </SignOutButton>
      </div>
    </aside>
  );
}
