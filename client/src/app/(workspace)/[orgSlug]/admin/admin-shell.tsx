"use client";

import PunchClock from "@/components/layouts/punch-clock";
import { getAccount, getWorkspace, logoutWorkspace } from "@/lib/workspace-state";
import { WorkspaceAvatar } from "@/components/ui/avatar";
import { WorkspaceBrand } from "@/components/layouts/workspace-brand";
import { workspaceHome } from "@/lib/api";
import { canOpenWorkspacePage } from "@/lib/workspace-permissions";

import Link from "next/link";
import { usePathname, useParams } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";

export type DashboardIconName =
  | "dashboard"
  | "customers"
  | "invoices"
  | "expenses"
  | "transactions"
  | "team"
  | "reports"
  | "notifications"
  | "profile"
  | "logout"
  | "sparkle"
  | "search"
  | "chevronDown"
  | "help"
  | "close"
  | "alertTriangle"
  | "userPlus"
  | "receipt"
  | "plus";

const iconPaths: Record<DashboardIconName, string> = {
  dashboard: "M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z",
  customers:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  invoices:
    "M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v5h5M9 12h7M9 16h7M9 8h1",
  expenses: "M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8M8 16h5",
  transactions:
    "M4 7h15m0 0-4-4m4 4-4 4M20 17H5m0 0 4 4m-4-4 4-4",
  team:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  reports: "M3 3v18h18M8 16v-4M13 16V7M18 16v-7",
  notifications:
    "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4",
  profile:
    "M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  logout: "M10 17l5-5-5-5M15 12H3M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6",
  sparkle:
    "m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 15l1 2.5 2.5 1-2.5 1L19 22l-1-2.5-2.5-1 2.5-1 1-2.5Z",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.35-4.35",
  chevronDown: "m6 9 6 6 6-6",
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01",
  close: "M18 6 6 18M6 6l12 12",
  alertTriangle:
    "m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0ZM12 9v4M12 17h.01",
  userPlus:
    "M15 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM19 8v6M16 11h6",
  receipt: "M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8M8 16h5",
  plus: "M12 5v14M5 12h14",
};

export function DashboardIcon({
  name,
  className,
}: {
  name: DashboardIconName;
  className: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}

type AdminShellContextValue = {
  query: string;
};

const AdminShellContext = createContext<AdminShellContextValue | null>(null);

export function useAdminShell() {
  const context = useContext(AdminShellContext);
  if (!context) {
    throw new Error("useAdminShell must be used within the admin layout.");
  }
  return context;
}

const navigation = [
  {
    title: "OVERVIEW",
    items: [{ label: "Dashboard", key: "dashboard", icon: "dashboard" }],
  },
  {
    title: "BUSINESS MANAGEMENT",
    items: [
      { label: "Customers", key: "customers", icon: "customers" },
      { label: "Invoices", key: "invoices", icon: "invoices" },
      { label: "Collections", key: "collections", icon: "invoices" },
    ],
  },
  {
    title: "FINANCIAL OPERATIONS",
    items: [
      { label: "Expenses", key: "expenses", icon: "expenses" },
      { label: "Transactions", key: "transactions", icon: "transactions" },
    ],
  },
  {
    title: "WORKSPACE",
    items: [
      { label: "Team Members", key: "team", icon: "team" },
      { label: "Reports", key: "reports", icon: "reports" },
    ],
  },
  {
    title: "ACCOUNT",
    items: [{ label: "My Profile", key: "profile", icon: "profile" }, { label: "Automation Inbox", key: "automations", icon: "notifications" }, { label: "Founder AI", key: "ai", icon: "dashboard" }],
  },
] as const;

function getOrganizationLabel(orgSlug?: string) {
  if (!orgSlug) return "TechNova Solutions";

  let label = orgSlug;
  for (let depth = 0; depth < 8 && /%[0-9a-f]{2}/i.test(label); depth += 1) {
    try {
      const decoded = decodeURIComponent(label);
      if (decoded === label) break;
      label = decoded;
    } catch {
      break;
    }
  }

  if (/%[0-9a-f]{2}/i.test(label) || /^[\d\W_]+$/.test(label)) {
    return "Organization";
  }

  return label
    .replace(/[-_]+/g, " ")
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function AdminSidebar({
  slug,
  organizationLabel,
}: {
  slug: string;
  organizationLabel: string;
}) {
  const pathname = usePathname();
  const base = `/${encodeURIComponent(slug)}/admin`;
  const currentSection = pathname.split("/").filter(Boolean)[2];
  const workspace = getWorkspace();
  const home = workspace?.role === "custom" ? workspaceHome(workspace) : `${base}/dashboard`;
  const visibleGroups = navigation.map((group) => ({
    title: group.title,
    items: group.items.filter((item) => !workspace || canOpenWorkspacePage(workspace, ["admin", item.key])),
  })).filter((group) => group.items.length);
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[154px] flex-col border-r border-white/[.09] bg-[#0d0e0e] px-2 py-3 lg:flex">
      <WorkspaceBrand href={home} className="mb-4 px-1.5" />
      <nav className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        {visibleGroups.map((group) => (
          <section key={group.title}>
            <p className="mb-1.5 px-1.5 text-[9px] font-medium text-white/55">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const href = `${base}/${item.key}`;
                const active = currentSection === item.key;
                return (
                  <Link
                    key={item.key}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2 rounded-md px-1.5 py-1 text-[12px] transition ${active ? "bg-[#123c32] font-medium text-[#72d9ad] ring-1 ring-inset ring-[#2eb88b]/25" : "text-white/80 hover:bg-white/[.07]"}`}
                  >
                    <span className="grid h-4 w-4 shrink-0 place-items-center text-white/65">
                      <DashboardIcon
                        name={item.icon}
                        className="h-3.5 w-3.5"
                      />
                    </span>
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </nav>
      <div className="shrink-0 rounded-lg border border-white/[.12] bg-white/[.045] p-2">
        <div className="flex items-center gap-1.5">
          <WorkspaceAvatar size={28} className="bg-[#a987e8]">
            <DashboardIcon name="profile" className="h-4 w-4 text-white" />
          </WorkspaceAvatar>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-medium">
              {getAccount()?.user.name ?? "Organization Admin"}
            </p>
            <p className="truncate text-[10px] text-white/60">
              {organizationLabel}
            </p>
          </div>
        </div>
        <button
          data-workspace-button="secondary"
          type="button"
          onClick={logoutWorkspace}
          className="mt-2 flex min-h-8 w-full items-center justify-center gap-1.5 rounded-md border border-white/[.12] px-2 text-[11px] font-medium transition-colors hover:bg-white/[.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          <DashboardIcon name="logout" className="h-3.5 w-3.5 shrink-0" />
          Logout
        </button>
      </div>
    </aside>
  );
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const slug = orgSlug;
  const organizationLabel = getWorkspace()?.name ?? getOrganizationLabel(orgSlug);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");

  return (
    <AdminShellContext.Provider value={{ query }}>
      <div className="workspace-buttons w-full bg-[#0c0d0d] text-white">
        <AdminSidebar slug={slug} organizationLabel={organizationLabel} />
        <header className="fixed inset-x-0 top-0 z-40 flex h-11 items-center justify-between gap-4 border-b border-white/[.08] bg-[#0c0d0d]/95 px-4 shadow-lg backdrop-blur-md sm:px-7 lg:left-[154px]">
          <div className="flex min-w-0 flex-1 items-center">
            <label className="flex h-7 w-full max-w-[206px] min-w-0 items-center gap-1 rounded-md border border-white/[.12] bg-white/[.045] px-2 text-[10px] text-white/45">
              <DashboardIcon name="search" className="h-3.5 w-3.5 shrink-0" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Search dashboard"
                placeholder="Search anything..."
                className="min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-white/45"
              />
              <kbd className="shrink-0 rounded bg-white/[.08] px-1">Ctrl K</kbd>
            </label>
          </div>
          <PunchClock />
        <div className="flex shrink-0 items-center gap-2 text-[12px] text-white/65 sm:gap-3">
            <button
              title="Notifications"
              aria-label="Notifications"
              onClick={() => setNotice("You're all caught up.")}
              className="grid h-7 w-7 place-items-center rounded-md hover:bg-white/[.08] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
            >
              <DashboardIcon name="notifications" className="h-4 w-4" />
            </button>
            <button
              title="Help"
              aria-label="Help"
              onClick={() => setNotice("Help center")}
              className="grid h-7 w-7 place-items-center rounded-md hover:bg-white/[.08] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
            >
              <DashboardIcon name="help" className="h-4 w-4" />
            </button>
            <WorkspaceAvatar size={24} className="bg-[#b19ae8]">
              <DashboardIcon name="profile" className="h-3.5 w-3.5 text-white" />
            </WorkspaceAvatar>
          </div>
        </header>
        <main className="min-h-dvh min-w-0 pt-11 has-[>[data-founder-ai]]:h-dvh has-[>[data-founder-ai]]:overflow-hidden lg:ml-[154px]">{children}</main>
        {notice && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-md border border-[#36c898]/30 bg-[#14382e] px-3 py-2 text-[12px] text-[#a6efd3] shadow-lg"
          >
            {notice}
            <button
              onClick={() => setNotice("")}
              aria-label="Dismiss"
              className="grid h-5 w-5 place-items-center hover:text-white"
            >
              <DashboardIcon name="close" className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </AdminShellContext.Provider>
  );
}
