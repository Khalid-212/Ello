"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function DeskIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="1.5" y="2.5" width="13" height="11" rx="2" stroke="currentColor" />
      <path d="M1.5 6.5h13" stroke="currentColor" />
      <path d="M6 6.5v7" stroke="currentColor" />
    </svg>
  );
}

function CallsIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3.2 2.8h3.1l.9 2.2-1.5 1a8.2 8.2 0 0 0 3.3 3.3l1-1.5 2.2.9v3.1c0 .6-.5 1.1-1.1 1A10.4 10.4 0 0 1 2.2 3.9c-.1-.6.4-1.1 1-1.1Z"
        stroke="currentColor"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BookingsIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="2.5" y="3" width="11" height="11" rx="1.5" stroke="currentColor" />
      <path d="M5 1.8v2.4M11 1.8v2.4M2.5 6.5h11" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

function LineIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2.5 8c0-3 2.2-5.5 5.5-5.5S13.5 5 13.5 8"
        stroke="currentColor"
        strokeLinecap="round"
      />
      <circle cx="8" cy="8" r="1.6" stroke="currentColor" />
      <path d="M5.2 11.5 8 13.2l2.8-1.7" stroke="currentColor" strokeLinejoin="round" />
    </svg>
  );
}

function CampaignsIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2.8 6.4v3.2l2.2.7 4.4 2.2V3.5L5 5.7l-2.2.7Z"
        stroke="currentColor"
        strokeLinejoin="round"
      />
      <path d="M11.2 6.1a2.6 2.6 0 0 1 0 3.8" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

function ContactsIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="3" y="2.5" width="10" height="11" rx="1.5" stroke="currentColor" />
      <path d="M5.5 5.5h5M5.5 8h5M5.5 10.5h3" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

function NumbersIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="3" y="1.8" width="10" height="12.4" rx="1.6" stroke="currentColor" />
      <path d="M6 12.4h4" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="2.2" stroke="currentColor" />
      <path
        d="M8 1.8v1.4M8 12.8v1.4M1.8 8h1.4M12.8 8h1.4M3.4 3.4l1 1M11.6 11.6l1 1M12.6 3.4l-1 1M4.4 11.6l-1 1"
        stroke="currentColor"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TeamIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="6" cy="5.5" r="2.2" stroke="currentColor" />
      <path
        d="M2.2 13c.4-2.3 1.9-3.5 3.8-3.5S9.4 10.7 9.8 13"
        stroke="currentColor"
        strokeLinecap="round"
      />
      <circle cx="11" cy="6" r="1.8" stroke="currentColor" />
      <path
        d="M10.2 13c.3-1.6 1.3-2.6 2.7-2.8 1.4.1 2.3 1.1 2.6 2.8"
        stroke="currentColor"
        strokeLinecap="round"
      />
    </svg>
  );
}

const ITEMS = [
  {
    href: "/dashboard",
    label: "Desk",
    icon: DeskIcon,
    active: (path: string) => path === "/dashboard",
  },
  {
    href: "/dashboard/calls",
    label: "Calls",
    icon: CallsIcon,
    active: (path: string) => path.startsWith("/dashboard/calls"),
  },
  {
    href: "/dashboard/bookings",
    label: "Bookings",
    icon: BookingsIcon,
    active: (path: string) => path.startsWith("/dashboard/bookings"),
  },
  {
    href: "/dashboard/contacts",
    label: "Contacts",
    icon: ContactsIcon,
    active: (path: string) => path.startsWith("/dashboard/contacts"),
  },
  {
    href: "/dashboard/campaigns",
    label: "Campaigns",
    icon: CampaignsIcon,
    active: (path: string) => path.startsWith("/dashboard/campaigns"),
  },
  {
    href: "/receptionist",
    label: "Line",
    icon: LineIcon,
    active: (path: string) => path.startsWith("/receptionist"),
  },
  {
    href: "/dashboard/numbers",
    label: "Numbers",
    icon: NumbersIcon,
    active: (path: string) => path.startsWith("/dashboard/numbers"),
  },
  {
    href: "/dashboard/settings",
    label: "Settings",
    icon: SettingsIcon,
    active: (path: string) => path.startsWith("/dashboard/settings"),
  },
  {
    href: "/dashboard/team",
    label: "Team",
    icon: TeamIcon,
    active: (path: string) => path.startsWith("/dashboard/team"),
  },
];

export function SidebarNav({ collapsed = false }: { collapsed?: boolean }) {
  const path = usePathname();
  return (
    <nav className="sidebar-nav" id="workspace-nav" aria-label="Workspace">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            className={item.active(path) ? "nav-active" : undefined}
            href={item.href}
            title={collapsed ? item.label : undefined}
          >
            <Icon />
            <span className="sidebar-label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function BellIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 2.2a3.6 3.6 0 0 0-3.6 3.6c0 2.4-.7 3.3-1.4 4.1h10c-.7-.8-1.4-1.7-1.4-4.1A3.6 3.6 0 0 0 8 2.2Z"
        stroke="currentColor"
        strokeLinejoin="round"
      />
      <path d="M6.4 13.2a1.7 1.7 0 0 0 3.2 0" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

export function LogoutIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M6.5 2.5H3.8A1.3 1.3 0 0 0 2.5 3.8v8.4A1.3 1.3 0 0 0 3.8 13.5h2.7" stroke="currentColor" />
      <path d="M6.5 8h7" stroke="currentColor" strokeLinecap="round" />
      <path d="M11.2 5.8 13.5 8l-2.3 2.2" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}
