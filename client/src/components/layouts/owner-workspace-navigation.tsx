"use client";

import { getAccount, logoutWorkspace } from "@/lib/workspace-state";
import { WorkspaceAvatar } from "@/components/ui/avatar";
import { WorkspaceBrand } from "@/components/layouts/workspace-brand";
import OwnerWorkspaceSearch from "./owner-workspace-search";
import { BellIcon, SignOutIcon, UserCircleIcon, SparkleIcon, LightningIcon } from "@phosphor-icons/react";
import { useOwnerInbox } from "@/components/notifications/owner-inbox";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

const groups = [
  { title: "OVERVIEW", items: [["dashboard", "Dashboard", "dashboard"]] },
  {
    title: "FINANCES",
    items: [
      ["financialOverview", "Financial Overview", "financial-overview"],
      ["transactions", "Transactions", "transactions"],
      ["invoices", "Invoices", "invoices"],
      ["invoices", "Collections", "collections"],
      ["financialOverview", "Cash Planning", "cash-planning"],
      ["expenses", "Expenses", "expenses"],
    ],
  },
  {
    title: "AI & AUTOMATION",
    items: [
      ["ai", "AI Assistant", "ai"],
      ["settings", "AI Settings", "ai-settings"],
      ["automation", "Automation Centre", "automations"],
    ],
  },
  {
    title: "BUSINESS",
    items: [
      ["customers", "Customers", "customers"],
      ["reports", "Reports", "reports"],
    ],
  },
  {
    title: "WORKSPACE",
    items: [
      ["team", "Team", "team"],
      ["settings", "Settings", "settings"],
      ["settings", "Workspace Setup", "setup"],
    ],
  },
];

const ownerSearchPages = [
  ...groups.flatMap(({ items }) => items.map(([, title, path]) => ({ title, path }))),
  { title: "Notifications", path: "notifications" },
  { title: "Profile", path: "profile" },
  { title: "Add Transaction", path: "transactions/add", keywords: ["new transaction"] },
  { title: "Create Invoice", path: "invoices/create", keywords: ["add invoice", "new invoice"] },
  { title: "Add Expense", path: "expenses/add", keywords: ["new expense"] },
  { title: "Add Customer", path: "customers/add", keywords: ["new customer", "new client"] },
  { title: "Invite Member", path: "team/invite", keywords: ["invite employee", "add team member"] },
  { title: "Manage Roles", path: "team/roles", keywords: ["permissions", "access"] },
];

function SidebarIcon({ name }: { name: string }) {
  if (name === "ai") return <SparkleIcon size={18} aria-hidden="true" />;
  if (name === "automation") return <LightningIcon size={18} aria-hidden="true" />;
  const icons: Record<string, ReactNode> = {
    dashboard: (
      <>
        <path d="m3 10 9-7 9 7" />
        <path d="M5 9v11h14V9M9 20v-6h6v6" />
      </>
    ),
    financialOverview: (
      <>
        <path d="M3 3v18h18" />
        <path d="M8 16v-4m5 4V7m5 9v-7" />
      </>
    ),
    transactions: (
      <>
        <path d="M4 7h15l-3-3" />
        <path d="m19 7-3 3M20 17H5l3 3" />
        <path d="m5 17 3-3" />
      </>
    ),
    invoices: (
      <>
        <path d="M6 3h9l4 4v14H6z" />
        <path d="M15 3v5h5M9 12h6m-6 4h6" />
      </>
    ),
    expenses: (
      <>
        <path d="M5 3h14v18l-3-2-2 2-3-2-3 2-3-2z" />
        <path d="M9 8h6m-6 4h6" />
      </>
    ),
    customers: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20v-1a6 6 0 0 1 12 0v1zM16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.5V20h-3" />
      </>
    ),
    reports: (
      <>
        <path d="M5 3h9l5 5v13H5z" />
        <path d="M14 3v5h5M8 17v-3m4 3v-6m4 6v-4" />
      </>
    ),
    team: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20v-1a6 6 0 0 1 12 0v1zM16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.5V20h-3" />
      </>
    ),
    settings: (
      <>
        <path d="M9.4 3.6 10 2h4l.6 1.6 1.7.7 1.6-.8 2.8 2.8-.8 1.6.7 1.7 1.6.6v4l-1.6.6-.7 1.7.8 1.6-2.8 2.8-1.6-.8-1.7.7L14 22h-4l-.6-1.6-1.7-.7-1.6.8-2.8-2.8.8-1.6-.7-1.7-1.6-.6v-4l1.6-.6.7-1.7-.8-1.6 2.8-2.8 1.6.8z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[17px] w-[17px]"
    >
      {icons[name]}
    </svg>
  );
}

export function OwnerSidebar({ activePage }: { activePage: string }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const base = `/${encodeURIComponent(orgSlug)}/owner`;
  const anchors: Record<string, string> = {
    Expenses: `${base}/expenses`,
    Customers: `${base}/customers`,
    Reports: `${base}/reports`,
    Team: `${base}/team`,
    Settings: `${base}/settings`,
  };

  return (
    <aside className="hidden h-full w-[184px] shrink-0 flex-col border-r border-white/[0.09] bg-[#0b0c0c] px-[9px] py-[12px] lg:flex">
      <WorkspaceBrand className="px-2" />
      <nav className="mt-7 min-h-0 flex-1 space-y-[25px] overflow-y-auto">
        {groups.map((group) => (
          <section key={group.title}>
            <h2 className="mb-[8px] px-[8px] text-[10px] font-medium text-white/55">{group.title}</h2>
            <ul className="space-y-[2px]">
              {group.items.map(([icon, label, slug]) => {
                const href = label === "Dashboard"
                  ? `${base}/dashboard`
                  : label === "Financial Overview"
                    ? `${base}/financial-overview`
                    : label === "Transactions"
                      ? `${base}/transactions`
                      : anchors[label] ?? `${base}/${slug}`;
                const selected = activePage === label;
                const linkStyle = selected
                  ? slug === "ai-settings" ? "bg-[#078438] font-medium text-white ring-1 ring-inset ring-[#11c95a]" : "bg-[#252626] font-medium text-white"
                  : "text-white/85 hover:bg-white/[0.06]";
                return (
                  <li key={label}>
                    <Link href={href} aria-current={selected ? "page" : undefined} className={`flex h-[30px] items-center gap-[9px] rounded-[7px] px-[9px] text-[12px] transition-colors ${linkStyle}`}>
                      <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center text-white/75">
                        <SidebarIcon name={icon} />
                      </span>
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>
      <div id="workspace" className="shrink-0 rounded-[9px] border border-white/[0.1] bg-[#161717] p-[8px]">
        <div className="flex items-center gap-[8px]">
          <WorkspaceAvatar size={28} className="bg-[#a68be8] text-sm">●</WorkspaceAvatar>
          <div className="text-[11px] leading-[1.35]"><p>{getAccount()?.user.name ?? "Workspace Owner"}</p><p className="text-white/60">Owner</p></div>
        </div>
        <button data-workspace-button="secondary" type="button" onClick={logoutWorkspace} className="mt-[8px] flex h-[27px] w-full items-center justify-center rounded-[6px] border border-white/[0.12] text-[11px] hover:bg-white/[0.06]">Logout</button>
      </div>
    </aside>
  );
}

export function OwnerNavbar({
  activePage,
  title,
  description,
  searchValue,
  onSearchChange,
  actions,
  breadcrumbs = true,
  breadcrumbExtra,
  activePageHref,
  headerLabel = "Founder OS",
}: {
  activePage: string;
  title: ReactNode;
  description?: ReactNode;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  actions?: ReactNode;
  breadcrumbs?: boolean;
  breadcrumbExtra?: ReactNode;
  activePageHref?: string;
  headerLabel?: ReactNode;
}) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const [internalSearch, setInternalSearch] = useState("");
  const [openPanel, setOpenPanel] = useState<"help" | "profile" | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const controls = useRef<HTMLDivElement>(null);
  const profileButton = useRef<HTMLButtonElement>(null);
  const helpButton = useRef<HTMLButtonElement>(null);
  const profilePanelId = useId();
  const { unreadCount } = useOwnerInbox();
  const currentSearch = searchValue ?? internalSearch;
  const base = `/${encodeURIComponent(orgSlug)}/owner`;

  useEffect(() => {
    if (!openPanel) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !controls.current?.contains(event.target)) setOpenPanel(null);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpenPanel(null);
      (openPanel === "profile" ? profileButton : helpButton).current?.focus();
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openPanel]);

  async function logout() {
    setLoggingOut(true);
    try {
      await logoutWorkspace();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-20 mb-[12px] bg-[#0e0f0f] pb-2 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-[12px] text-white/60">
          {breadcrumbs ? <><Link href={`${base}/dashboard`} className="hover:text-white">Dashboard</Link><span className="mx-2">/</span>{activePageHref ? <Link href={activePageHref} className="hover:text-white">{activePage}</Link> : <span className="text-white">{activePage}</span>}{breadcrumbExtra && <><span className="mx-2">/</span><span className="text-white">{breadcrumbExtra}</span></>}</> : <span className="text-white/70">{headerLabel}</span>}
        </div>
        <div className="flex min-w-0 basis-full items-center gap-3 sm:basis-auto">
          <OwnerWorkspaceSearch orgSlug={orgSlug} pages={ownerSearchPages} value={currentSearch} onChange={onSearchChange ?? setInternalSearch} />
          <div ref={controls} className="relative flex shrink-0 items-center gap-2" onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setOpenPanel(null);
          }}>
            <Link href={`${base}/notifications`} aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"} className="relative flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white">
              <BellIcon size={20} aria-hidden="true" />
              {unreadCount > 0 && <span aria-hidden="true" className="absolute right-1 top-1 size-2.5 rounded-full bg-[#18cc83] ring-2 ring-[#0e0f0f]" />}
            </Link>
            <button ref={helpButton} type="button" aria-label="Help" aria-expanded={openPanel === "help"} onClick={() => setOpenPanel((current) => current === "help" ? null : "help")} className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-[19px] w-[19px]" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.4 2.4 0 1 1 4.1 1.7c-1.1 1.1-1.8 1.4-1.8 3"/><path d="M12 17.3h.01"/></svg>
            </button>
            <button ref={profileButton} type="button" aria-label="Owner profile menu" aria-expanded={openPanel === "profile"} aria-controls={openPanel === "profile" ? profilePanelId : undefined} onClick={() => setOpenPanel((current) => current === "profile" ? null : "profile")} className="grid size-9 place-items-center rounded-full hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-emerald-400">
              <WorkspaceAvatar size={28} className="bg-[#a994df] text-white">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-[22px] w-[22px]"><circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0z"/></svg>
              </WorkspaceAvatar>
            </button>
            {openPanel === "profile" && <div id={profilePanelId} className="absolute right-0 top-full z-30 mt-2 w-44 space-y-1 rounded-[9px] border border-white/10 bg-[#191a1a] p-1.5 shadow-xl">
              <Link href={`${base}/profile`} onClick={() => setOpenPanel(null)} data-workspace-button="secondary" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-white">
                <UserCircleIcon size={18} aria-hidden="true" /> Profile
              </Link>
              <button type="button" onClick={logout} disabled={loggingOut} data-workspace-button="secondary" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-white">
                <SignOutIcon size={18} aria-hidden="true" /> Logout
              </button>
            </div>}
            {openPanel === "help" && <div role="dialog" aria-label="Help" className="absolute right-0 top-full z-30 mt-2 w-[min(290px,calc(100vw-32px))] rounded-[9px] border border-white/10 bg-[#191a1a] p-3 text-[11px] shadow-xl"><h2 className="font-semibold">{activePage} help</h2><p className="mt-2 leading-5 text-white/65">Use search and the {activePage.toLowerCase()} controls to find the information you need.</p></div>}
          </div>
        </div>
      </div>
      {(title || description || actions) && <div className="mt-[10px] flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-[24px] font-bold tracking-[-0.03em]">{title}</h1>{description && <p className="mt-[2px] text-[13px] text-white/65">{description}</p>}</div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>}
    </header>
  );
}

export function OwnerWorkspacePage({
  id,
  showNavbar = true,
  activePage,
  title,
  description,
  searchValue,
  onSearchChange,
  actions,
  breadcrumbs,
  breadcrumbExtra,
  children,
  contentClassName = "min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[16px] lg:py-[7px]",
}: {
  id?: string;
  showNavbar?: boolean;
  activePage: string;
  title: ReactNode;
  description?: ReactNode;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  actions?: ReactNode;
  breadcrumbs?: boolean;
  breadcrumbExtra?: ReactNode;
  children: ReactNode;
  contentClassName?: string;
}) {
  return (
    <section id={id} className={contentClassName}>
      {showNavbar && <OwnerNavbar activePage={activePage} title={title} description={description} searchValue={searchValue} onSearchChange={onSearchChange} actions={actions} breadcrumbs={breadcrumbs} breadcrumbExtra={breadcrumbExtra} />}
      {children}
    </section>
  );
}
