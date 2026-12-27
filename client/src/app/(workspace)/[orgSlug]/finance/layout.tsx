"use client";

import PunchClock from "@/components/layouts/punch-clock";
import { workspaceHome } from "@/lib/api";
import { getAccount, getWorkspace, logoutWorkspace } from "@/lib/workspace-state";
import { WorkspaceAvatar } from "@/components/ui/avatar";
import { WorkspaceBrand } from "@/components/layouts/workspace-brand";
import { canOpenWorkspacePage } from "@/lib/workspace-permissions";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

const navGroups = [
  { title: "OVERVIEW", links: [["Finance Dashboard", "dashboard"], ["Automation Inbox", "automations"], ["Founder AI", "ai"]] },
  {
    title: "FINANCIAL MANAGEMENT",
    links: [
      ["Transactions", "transactions"],
      ["Invoices & Receivables", "invoices"],
      ["Collections", "collections"],
      ["Expenses & Approvals", "expenses"],
      ["Accounts & Cash", "accounts"],
      ["Reconciliation", "reconciliation"],
    ],
  },
  {
    title: "FINANCIAL ANALYSIS",
    links: [
      ["Cash Flow", "cash-flow"],
      ["Cash Planning", "cash-planning"],
      ["Reports", "reports"],
      ["Activity", "activity"],
      ["Categories", "categories"],
    ],
  },
  { title: "ACCOUNT", links: [["My Profile", "profile"]] },
] as const;

const iconPaths = {
  ai: "M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z",
  automations: "M3 5h18v14H3zM3 13h5l2 3h4l2-3h5",
  activity: "M3 12h4l3-7 4 14 3-7h4",
  dashboard: "M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z",
  transactions: "M4 7h15m0 0-4-4m4 4-4 4M20 17H5m0 0 4 4m-4-4 4-4",
  invoices:
    "M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v5h5M9 12h7M9 16h7",
  expenses: "M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8M8 16h5",
  collections: "M7 3h10v18H7zM9 8h6M9 12h6M9 16h4",
  "cash-planning": "M3 18h18M5 15l4-5 4 3 6-8M16 5h3v3",
  accounts: "M3 8h18v12H3zM3 8l2-4h14l2 4M16 14h2",
  reconciliation:
    "m5 7 3-3 3 3M8 4v8a4 4 0 0 0 4 4h7m0 0-3-3m3 3-3 3",
  "cash-flow": "M3 18h18M5 15l4-5 4 3 6-8M16 5h3v3",
  reports: "M5 3h9l5 5v13H5zM14 3v5h5M8 17v-3m4 3v-6m4 6v-4",
  categories: "M20 13 13 20 4 11V4h7zM8 8h.01",
  notifications:
    "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4",
  profile: "M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.35-4.35",
  chevronDown: "m6 9 6 6 6-6",
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01",
} as const;

type FinanceIconName = keyof typeof iconPaths;

function FinanceIcon({
  name,
  className,
}: {
  name: FinanceIconName;
  className: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}

function getOrganizationDetails(orgSlug: string) {
  let decodedSlug = orgSlug;
  for (
    let depth = 0;
    depth < 8 && /%[0-9a-f]{2}/i.test(decodedSlug);
    depth += 1
  ) {
    try {
      const decoded = decodeURIComponent(decodedSlug);
      if (decoded === decodedSlug) break;
      decodedSlug = decoded;
    } catch {
      break;
    }
  }

  const isPlaceholder = /^\{[^{}]+\}$/.test(decodedSlug);
  const isDemo = decodedSlug.toLowerCase() === "demo";
  const name =
    isPlaceholder || isDemo
      ? "TechNova Solutions"
      : decodedSlug
          .replace(/[-_]+/g, " ")
          .trim()
          .replace(/\b\w/g, (letter) => letter.toUpperCase());

  return {
    slug: isPlaceholder ? "demo" : decodedSlug,
    name: name || "TechNova Solutions",
  };
}

export default function FinanceLayout({ children }: { children: ReactNode }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const [openPanel, setOpenPanel] = useState<"notifications" | "help" | "profile" | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [notificationsRead, setNotificationsRead] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const workspace = getWorkspace();
  const organization = workspace ?? getOrganizationDetails(orgSlug);
  const roleLabel = workspace?.roleName ?? "Finance Manager";
  const base = `/${encodeURIComponent(organization.slug)}/finance`;
  const home = workspace?.role === "custom" ? workspaceHome(workspace) : `${base}/dashboard`;
  const visibleGroups = navGroups.map((group) => ({
    title: group.title,
    links: group.links.filter(([, slug]) => !workspace || canOpenWorkspacePage(workspace, ["finance", slug])),
  })).filter((group) => group.links.length);
  const pathSegments = pathname.split("/").filter(Boolean);
  const financeIndex = pathSegments.indexOf("finance");
  const financeSegments =
    financeIndex === -1 ? [] : pathSegments.slice(financeIndex + 1);
  const active = financeSegments[0] ?? "dashboard";
  const organizations = getAccount()?.workspaces ?? [];
  const searchablePages = visibleGroups.flatMap((group) => group.links.map(([label, slug]) => ({ label, slug })))
    .filter(({ slug }) => ["dashboard", "transactions", "invoices", "expenses", "accounts", "reconciliation", "cash-flow"].includes(slug));
  const matchingPages = searchablePages.filter(({ label }) =>
    label.toLowerCase().includes(searchTerm.trim().toLowerCase()),
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape") setOpenPanel(null);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) setOpenPanel(null);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  const navigateToSearchResult = () => {
    const result = matchingPages[0];
    if (!result) return;
    router.push(`${base}/${result.slug}`);
    setSearchTerm("");
    searchRef.current?.blur();
  };

  return (
    <main className="workspace-buttons flex h-dvh w-full overflow-hidden bg-[#0d0f0f] text-white">
      <aside className="hidden h-full w-[168px] shrink-0 flex-col border-r border-white/[.1] bg-[#0a0c0c] px-[6px] py-[12px] md:flex">
        <WorkspaceBrand href={home} className="px-1.5" />
        <div className="relative mt-4">
          <p className="mb-1.5 px-1.5 text-[9px] font-medium text-white/55">
            ORGANIZATION
          </p>
          <select
            aria-label="Organization"
            value={organization.slug}
            onChange={(event) => {
              const selected = organizations.find(({ slug }) => slug === event.currentTarget.value);
              if (selected) router.push(workspaceHome(selected));
            }}
            className="h-[28px] w-full appearance-none rounded-md border border-white/[.12] bg-[#191b1d] px-2 pr-7 text-[10px] outline-none focus-visible:border-[#32cca0]"
          >
            {organizations.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
          <FinanceIcon
            name="chevronDown"
            className="pointer-events-none absolute right-2 top-[25px] h-3 w-3 text-white/60"
          />
        </div>
        <nav className="mt-5 min-h-0 flex-1 space-y-[17px] overflow-y-auto">
          {visibleGroups.map((group) => (
            <section key={group.title}>
              <h2 className="mb-1.5 px-1.5 text-[9px] font-medium text-white/55">
                {group.title}
              </h2>
              <ul className="space-y-[2px]">
                {group.links.map(([label, slug]) => {
                  const href = `${base}/${slug}`;
                  const selected = active === slug;
                  return (
                    <li key={slug}>
                      <Link
                        href={href}
                        aria-current={selected ? "page" : undefined}
                        className={`flex h-[29px] items-center gap-2 rounded-md px-2 text-[11px] transition-colors ${selected ? "bg-[#123c32] font-medium text-[#72d9ad] ring-1 ring-inset ring-[#2eb88b]/25" : "text-white/80 hover:bg-white/[.07]"}`}
                      >
                        <span className="grid h-4 w-4 shrink-0 place-items-center text-white/75">
                          <FinanceIcon
                            name={slug}
                            className="h-[15px] w-[15px]"
                          />
                        </span>
                        <span className="min-w-0 truncate">{label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </nav>
        <div className="shrink-0 rounded-[8px] border border-white/[.13] bg-[#181a1b] p-1.5">
          <div className="flex items-center gap-1.5">
            <WorkspaceAvatar size={28} className="bg-gradient-to-br from-[#e9eff4] to-[#8c9bad] text-[9px] font-bold text-[#27313e]">
              FM
            </WorkspaceAvatar>
            <span className="min-w-0">
              <strong className="block truncate text-[10px]">
                {getAccount()?.user.name ?? roleLabel}
              </strong>
              <small className="block truncate text-[9px] text-white/55">
                {organization.name}
              </small>
            </span>
          </div>
          <button
            data-workspace-button="secondary"
            type="button"
            onClick={logoutWorkspace}
            className="mt-1.5 h-[24px] w-full rounded-[5px] border border-white/[.12] text-[10px] hover:bg-white/[.06]"
          >
            Logout
          </button>
        </div>
      </aside>
      <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header ref={headerRef} className="sticky top-0 z-20 flex h-[56px] shrink-0 items-center gap-3 border-b border-white/[.09] bg-[#101212]/95 px-3 backdrop-blur sm:px-4 lg:px-5">
          <div className="hidden min-w-0 max-w-[190px] flex-1 items-center gap-2 sm:flex">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-400/15 text-[10px] font-semibold text-violet-200">
              {organization.name.charAt(0)}
            </span>
            <span className="min-w-0">
              <strong className="block truncate text-[11px] font-medium text-white/90">
                {organization.name}
              </strong>
              <small className="block text-[9px] leading-3 text-white/50">
                {roleLabel}
              </small>
            </span>
          </div>
          <div className="relative flex h-[34px] min-w-0 flex-1 items-center gap-2 rounded-[8px] border border-white/[.12] bg-[#191b1d] px-2.5 text-[11px] text-white/55 transition-colors focus-within:border-white/25 sm:max-w-[390px]">
            <FinanceIcon name="search" className="h-4 w-4 shrink-0" />
            <input
              ref={searchRef}
              aria-label="Search finance"
              placeholder="Search anything..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") navigateToSearchResult();
                if (event.key === "Escape") setSearchTerm("");
              }}
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-white/55"
            />
            <kbd className="hidden shrink-0 rounded border border-white/[.08] bg-white/[.04] px-1.5 py-0.5 text-[9px] text-white/45 sm:block">
              Ctrl K
            </kbd>
            {searchTerm.trim() && (
              <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-lg border border-white/[.12] bg-[#191b1d] p-1.5 shadow-xl">
                {matchingPages.length ? matchingPages.map(({ label, slug }) => (
                  <button key={slug} type="button" onClick={() => { router.push(`${base}/${slug}`); setSearchTerm(""); }} className="flex w-full items-center rounded-md px-2.5 py-2 text-left text-white/85 hover:bg-white/[.08] hover:text-white">
                    <FinanceIcon name={slug} className="mr-2 h-4 w-4 text-white/55" />{label}
                  </button>
                )) : <p className="px-2.5 py-2 text-white/55">No finance pages found</p>}
              </div>
            )}
          </div>
          <PunchClock />
        <div className="relative ml-auto flex shrink-0 items-center gap-1 text-white/65">
            {workspace?.role !== "custom" && <button
              type="button"
              aria-label="Notifications"
              onClick={() => router.push(`${base}/notifications`)}
              className="relative grid h-9 w-9 place-items-center rounded-lg transition-colors hover:bg-white/[.06] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#32cca0]"
            >
              <FinanceIcon name="notifications" className="h-[18px] w-[18px]" />
              {!notificationsRead && <span className="absolute right-[7px] top-[7px] h-1.5 w-1.5 rounded-full bg-sky-400 ring-2 ring-[#101212]" />}
            </button>}
            <button
              type="button"
              aria-label="Help"
              aria-expanded={openPanel === "help"}
              onClick={() =>
                setOpenPanel((current) =>
                  current === "help" ? null : "help",
                )
              }
              className="grid h-9 w-9 place-items-center rounded-lg transition-colors hover:bg-white/[.06] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#32cca0]"
            >
              <FinanceIcon name="help" className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              aria-label="Profile menu"
              aria-expanded={openPanel === "profile"}
              onClick={() => setOpenPanel((current) => current === "profile" ? null : "profile")}
              className="ml-1 rounded-full"
            >
              <WorkspaceAvatar size={32} className="border border-violet-200/20 bg-violet-300 text-[11px] font-semibold text-violet-950">
                V
              </WorkspaceAvatar>
            </button>
            {openPanel && (
              <div role="region" aria-label={openPanel === "notifications" ? "Notifications" : openPanel === "help" ? "Finance help" : "Profile menu"} className="absolute right-0 top-full z-30 mt-2 w-[min(300px,calc(100vw-24px))] rounded-[10px] border border-white/[.12] bg-[#191b1d] p-3.5 text-[11px] shadow-xl">
                <h2 className="font-semibold text-white">{openPanel === "notifications" ? "Notifications" : openPanel === "help" ? "Workspace help" : roleLabel}</h2>
                <p className="mt-1.5 leading-5 text-white/65">{openPanel === "notifications" ? (notificationsRead ? "You’re all caught up." : "Expense approvals and receivables need your attention.") : openPanel === "help" ? "Open a finance area to manage its records and activity." : organization.name}</p>
                {openPanel === "notifications" && !notificationsRead ? <div className="mt-2 flex gap-2"><Link data-workspace-button="secondary" onClick={() => setOpenPanel(null)} href={`${base}/expenses`} className="flex-1 rounded-md bg-white/[.06] px-2 py-2 text-center text-white/85 hover:bg-white/[.1]">Review expenses</Link><Link data-workspace-button="secondary" onClick={() => setOpenPanel(null)} href={`${base}/invoices`} className="flex-1 rounded-md bg-white/[.06] px-2 py-2 text-center text-white/85 hover:bg-white/[.1]">Open invoices</Link></div> : null}
                {openPanel === "notifications" ? <button type="button" onClick={() => setNotificationsRead(true)} className="mt-2 text-[#70d9ae] hover:text-white">Mark all as read</button> : null}
                {openPanel === "help" ? <div className="mt-2 grid grid-cols-2 gap-1">{searchablePages.slice(0, 6).map(({ label, slug }) => <Link key={slug} onClick={() => setOpenPanel(null)} href={`${base}/${slug}`} className="rounded-md px-2 py-2 text-white/75 hover:bg-white/[.08] hover:text-white">{label}</Link>)}</div> : null}
                {openPanel === "profile" ? <div className="mt-2 space-y-1"><Link onClick={() => setOpenPanel(null)} href={`${base}/profile`} className="block rounded-md px-2 py-2 text-white/80 hover:bg-white/[.08]">My profile</Link><Link onClick={() => setOpenPanel(null)} href={home} className="block rounded-md px-2 py-2 text-white/80 hover:bg-white/[.08]">Workspace dashboard</Link><button type="button" onClick={() => router.push("/")} className="w-full rounded-md px-2 py-2 text-left text-red-300 hover:bg-white/[.08]">Log out</button></div> : null}
              </div>
            )}
          </div>
        </header>
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</div>
      </section>
    </main>
  );
}
