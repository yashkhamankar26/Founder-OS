"use client";

import { useParams, usePathname } from "next/navigation";
import Link from "next/link";
import { getAccount, readResource, saveResource, subscribe } from "@/lib/workspace-state";

import { useSyncExternalStore, useMemo, useState, type FormEvent } from "react";

import { readExpenses, saveExpenses } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";

type NotificationItem = {
  id: string | number;
  title: string;
  detail: string;
  time: string;
  kind: "approval" | "invoice" | "alert" | "team";
  read: boolean;
  decision?: string;
  expenseId?: string;
  invoiceId?: string;
};
type Preference = {
  label: string;
  channel: "email" | "in-app";
  enabled: boolean;
};
const panel =
  "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#191c1d,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.16)]";
const storageKey = "founder-os-finance-notifications";
const empty: { items: NotificationItem[]; preferences: Preference[] } = { items: [], preferences: [] };
const initialPreferences: Preference[] = [
  { label: "New Invoices", channel: "email", enabled: true },
  { label: "New Invoices", channel: "in-app", enabled: true },
  { label: "New Invites", channel: "in-app", enabled: true },
  { label: "Expense Approvals", channel: "email", enabled: true },
  { label: "Team Invites", channel: "in-app", enabled: true },
  { label: "Team Invites", channel: "in-app", enabled: true },
  { label: "Team Invites", channel: "email", enabled: true },
  { label: "Team Updates", channel: "email", enabled: true },
  { label: "Expense Approvals", channel: "in-app", enabled: true },
];

function Glyph({ kind }: { kind: NotificationItem["kind"] }) {
  const paths = {
    approval: "M5 7h14v12H5zM5 7l3-3h8l3 3M15 12h4M8 12h3",
    invoice:
      "M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v5h5M9 13h6M9 17h6",
    alert: "M12 3 2.8 20h18.4L12 3Zm0 6v5m0 3h.01",
    team: "M16 20v-1.5a4.5 4.5 0 0 0-4.5-4.5h-3A4.5 4.5 0 0 0 4 18.5V20m6-9a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm6-6a3.5 3.5 0 0 1 0 6m2 3a4.5 4.5 0 0 1 2 3.5V20",
  };
  const tone = {
    approval: "bg-orange-500/20 text-orange-300",
    invoice: "bg-blue-500/20 text-blue-300",
    alert: "bg-red-500/20 text-red-300",
    team: "bg-violet-500/20 text-violet-300",
  }[kind];
  return (
    <span
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${tone}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <path d={paths[kind]} />
      </svg>
    </span>
  );
}

function Switch({
  enabled,
  label,
  onChange,
}: {
  enabled: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <label className="relative inline-flex h-6 w-10 cursor-pointer items-center">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={enabled}
        onChange={onChange}
        className="peer sr-only"
      />
      <span
        className={`absolute inset-0 rounded-full transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-emerald-300 ${enabled ? "bg-emerald-500" : "bg-white/20"}`}
      />
      <span
        className={`pointer-events-none absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow transition-transform ${enabled ? "translate-x-4" : ""}`}
      />
    </label>
  );
}

export default function FinanceNotificationsPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const shell = usePathname().includes("/admin/") ? "admin" : "finance";
  const collections = "/" + encodeURIComponent(orgSlug) + "/" + shell + "/collections";
  const notifications = useSyncExternalStore(subscribe, () => readResource(storageKey, empty), () => empty);
  const items = notifications.items;
  const preferences = notifications.preferences.length ? notifications.preferences : initialPreferences;
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [composeOpen, setComposeOpen] = useState(false);
  const [newMessage, setNewMessage] = useState("");
  const [toast, setToast] = useState("");



  const filtered = useMemo(
    () =>
      items.filter((item) =>
        `${item.title} ${item.detail} ${item.kind}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [items, query],
  );
  const visible = filtered.slice((page - 1) * 10, page * 10);
  const pendingCount =
    items.filter((item) => item.kind === "approval" && !item.decision).length;
  const systemCount = items.filter((item) => item.kind === "alert").length;
  const teamCount = items.filter((item) => item.kind === "team").length;

  function saveItems(next: NotificationItem[]) {
    return saveResource(storageKey, { items: next, preferences });
  }
  function savePreferences(next: Preference[]) {
    return saveResource(storageKey, { items, preferences: next });
  }
  async function decide(item: NotificationItem, decision: "Approved" | "Rejected") {
    const expenses = readExpenses();
    const expense = expenses.find((row) => row.id === item.expenseId);
    if (!expense || expense.status !== "Pending") { setToast("This expense has already been reviewed or is unavailable."); return; }
    const expenseSaved = saveExpenses(expenses.map((row) => row.id === expense.id ? { ...row, status: decision } : row));
    const notificationSaved = saveItems(items.map((row) => row.id === item.id ? { ...row, decision, read: true } : row));
    if (await expenseSaved && await notificationSaved) setToast("Expense " + decision.toLowerCase() + ".");
  }
  async function createNotification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = [
      {
        id: Date.now(),
        title: newMessage.trim(),
        detail: getAccount()?.user.name || "Workspace member",
        time: "Just now",
        kind: "team" as const,
        read: false,
      },
      ...items,
    ];
    if (!(await saveItems(next))) return;
    setNewMessage("");
    setComposeOpen(false);
    setPage(1);
    setToast("Notification added to the stream.");
  }

  return (
    <main className="w-full min-w-0 space-y-2.5 px-3 pb-6 pt-4 text-white sm:px-4 lg:px-[17px]">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[25px] font-bold tracking-tight">
            Notifications
          </h1>
          <p className="text-sm text-white/60">
            Manage and review system alerts, approval requests, and business
            activity updates.
          </p>
        </div>
        <button
          data-workspace-button="primary"
          onClick={() => setComposeOpen(true)}
          className="h-9 self-start rounded-lg bg-gradient-to-r from-[#35d1a3] to-[#20bd8f] px-4 text-sm font-semibold text-white hover:brightness-110"
        >
          ＋ Notifications
        </button>
      </header>
      {toast && (
        <p
          role="status"
          className="rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
        >
          {toast}
        </p>
      )}
      <div className="relative max-w-[425px]">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(1);
          }}
          aria-label="Search notifications"
          placeholder="Search notifications, references..."
          className="h-9 w-full rounded-lg border border-white/[.13] bg-[#202325] pl-9 pr-3 text-sm outline-none placeholder:text-white/45 focus:border-white/25"
        />
      </div>

      <section className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        {[
          {
            title: "All Notifications",
            value: 140,
            note: "",
            tone: "blue",
            icon: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
          },
          {
            title: "Pending Approvals",
            value: pendingCount,
            note: "e.g., for expenses",
            tone: "amber",
            icon: "M12 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm0 3v4l3 2M5 21h14",
          },
          {
            title: "System Alerts",
            value: systemCount,
            note: "",
            tone: "red",
            icon: "M12 3 2.8 20h18.4L12 3Zm0 6v5m0 3h.01",
          },
          {
            title: "Team Updates",
            value: teamCount,
            note: "",
            tone: "violet",
            icon: "M4 10v4h3l8 4V6l-8 4H4Zm11-1a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12",
          },
        ].map((card) => (
          <article
            key={card.title}
            className={`${panel} relative min-h-[102px] p-3`}
          >
            <span
              className={`absolute right-3 top-3 rounded-full px-2 py-0.5 text-xs ${card.tone === "blue" ? "bg-blue-500/20 text-blue-300" : card.tone === "amber" ? "bg-amber-500/20 text-amber-300" : card.tone === "red" ? "bg-red-500/20 text-red-300" : "bg-violet-500/20 text-violet-300"}`}
            >
              {card.value}
            </span>
            <div className="flex items-start gap-2">
              <span
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${card.tone === "blue" ? "bg-blue-500/20 text-blue-300" : card.tone === "amber" ? "bg-amber-500/20 text-amber-300" : card.tone === "red" ? "bg-red-500/20 text-red-300" : "bg-violet-500/20 text-violet-300"}`}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                >
                  <path d={card.icon} />
                </svg>
              </span>
              <div>
                <p className="text-sm text-white/80">{card.title}</p>
                <p className="text-[25px] font-bold leading-7">{card.value}</p>
                {card.note && (
                  <p className="text-xs text-white/50">{card.note}</p>
                )}
              </div>
            </div>
          </article>
        ))}
      </section>

      <section className="grid gap-2.5 xl:grid-cols-[minmax(0,1.75fr)_minmax(290px,.8fr)]">
        <article className={`${panel} p-3`}>
          <div className="flex items-center justify-between border-b border-white/[.12] pb-2">
            <h2 className="text-xl font-medium">Notification Stream</h2>
            <button
              onClick={() =>
                saveItems(items.map((item) => ({ ...item, read: true })))
              }
              className="text-xs text-emerald-300 hover:text-white"
            >
              Mark all read
            </button>
          </div>
          <div className="divide-y divide-white/[.12]">
            {visible.map((item) => (
              <div
                key={item.id}
                className={`flex gap-2.5 py-3 ${item.read ? "opacity-65" : ""}`}
              >
                <Glyph kind={item.kind} />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] leading-5">
                    {item.title}
                    {!item.read && (
                      <span className="ml-2 inline-block h-1.5 w-1.5 rounded-full bg-sky-400 align-middle" />
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-white/55">{item.detail}</p>
                  <p className="mt-2 text-xs text-white/45">{item.time}</p>
                  {item.decision && (
                    <p className="mt-1 text-xs text-emerald-300">
                      {item.decision}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap content-end items-center justify-end gap-1.5">
                  {item.kind === "approval" && !item.decision ? (
                    <>
                      <button
                        data-workspace-button="primary"
                        onClick={() => decide(item, "Approved")}
                        className="rounded-md border border-emerald-400/30 bg-emerald-500/15 px-2 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => decide(item, "Rejected")}
                        className="rounded-md border border-red-400/25 bg-red-500/15 px-2 py-1 text-xs font-medium text-red-300 hover:bg-red-500/25"
                      >
                        Reject ↗
                      </button>
                    </>
                  ) : item.invoiceId ? (
                    <Link href={collections + "?invoice=" + encodeURIComponent(item.invoiceId)} data-workspace-button="secondary" className="rounded-md px-2 py-1">
                      Open collection
                    </Link>
                  ) : item.kind === "invoice" ? (
                    <button
                      onClick={() =>
                        saveItems(
                          items.map((row) =>
                            row.id === item.id ? { ...row, read: true } : row,
                          ),
                        )
                      }
                      className="rounded-md border border-blue-400/25 bg-blue-500/15 px-2 py-1 text-xs text-blue-300 hover:bg-blue-500/25"
                    >
                      Invoice ↗
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
            {visible.length === 0 && (
              <p className="py-10 text-center text-sm text-white/50">
                No notifications match your search.
              </p>
            )}
          </div>
          <div className="flex items-center justify-between pt-2 text-xs text-white/60">
            <span>
              {filtered.length
                ? `${(page - 1) * 10 + 1}-${Math.min(page * 10, filtered.length)} of ${query ? filtered.length : 140}`
                : "0 notifications"}
            </span>
            <div className="flex gap-1">
              <button
                data-workspace-button="secondary"
                disabled={page === 1}
                onClick={() => setPage(1)}
                aria-label="First page"
                className="rounded border border-white/10 px-2 py-1 disabled:opacity-30"
              >
                |‹
              </button>
              <button
                data-workspace-button="secondary"
                disabled={page === 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                aria-label="Previous page"
                className="rounded border border-white/10 px-2 py-1 disabled:opacity-30"
              >
                ‹
              </button>
              <button
                data-workspace-button="secondary"
                disabled={page >= Math.ceil(filtered.length / 10)}
                onClick={() => setPage((value) => value + 1)}
                aria-label="Next page"
                className="rounded border border-white/10 px-2 py-1 disabled:opacity-30"
              >
                ›
              </button>
              <button
                data-workspace-button="secondary"
                disabled={page >= Math.ceil(filtered.length / 10)}
                onClick={() => setPage(Math.ceil(filtered.length / 10))}
                aria-label="Last page"
                className="rounded border border-white/10 px-2 py-1 disabled:opacity-30"
              >
                ›|
              </button>
            </div>
          </div>
        </article>

        <aside className={`${panel} p-3`}>
          <h2 className="text-xl font-medium">Notification Preferences</h2>
          <div className="mt-2 divide-y divide-white/[.1]">
            {preferences.map((preference, index) => (
              <div
                key={`${preference.label}-${preference.channel}-${index}`}
                className="flex min-h-[36px] items-center gap-2 text-sm"
              >
                <span className="min-w-0 flex-1 truncate">
                  {preference.label}
                </span>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4 shrink-0 text-white/50"
                >
                  <path d="M3 5h18v14H3zM3 6l9 7 9-7" />
                </svg>
                <span className="w-10 text-xs text-white/70">
                  {preference.channel}
                </span>
                <Switch
                  enabled={preference.enabled}
                  label={`${preference.label} ${preference.channel}`}
                  onChange={() =>
                    savePreferences(
                      preferences.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, enabled: !item.enabled }
                          : item,
                      ),
                    )
                  }
                />
              </div>
            ))}
          </div>
        </aside>
      </section>

      {composeOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setComposeOpen(false);
          }}
        >
          <form
            onSubmit={createNotification}
            className="w-full max-w-md space-y-4 rounded-xl border border-white/15 bg-[#171a1b] p-5 shadow-2xl"
          >
            <h2 className="text-lg font-semibold">New Notification</h2>
            <label className="block text-sm text-white/75">
              Message
              <input
                required
                maxLength={180}
                autoFocus
                value={newMessage}
                onChange={(event) => setNewMessage(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#101313] px-3 text-sm text-white"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                data-workspace-button="secondary"
                type="button"
                onClick={() => setComposeOpen(false)}
                className="h-9 rounded-lg border border-white/15 px-4 text-sm"
              >
                Cancel
              </button>
              <button data-workspace-button="primary" className="h-9 rounded-lg bg-emerald-500 px-4 text-sm font-semibold">
                Add Notification
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
