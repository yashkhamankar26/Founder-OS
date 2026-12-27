"use client";

import {
  ArrowSquareOutIcon, BellIcon, CalendarBlankIcon, ChartBarIcon, CheckIcon, CoinsIcon,
  DotsThreeVerticalIcon, DownloadSimpleIcon, FileTextIcon, GearIcon, UserPlusIcon, XIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { OwnerNavbar } from "@/components/layouts/owner-workspace-navigation";
import { refreshWorkspace } from "@/lib/workspace-state";
import { ownerInboxPath, useOwnerInbox, type OwnerNotification } from "./owner-inbox";

const zone = "Asia/Kolkata";
const dayKey = new Intl.DateTimeFormat("sv-SE", { timeZone: zone });
const timeLabel = new Intl.DateTimeFormat("en-IN", {
  timeZone: zone, hour: "2-digit", minute: "2-digit", hour12: true,
});
const dateLabel = new Intl.DateTimeFormat("en-US", { timeZone: zone, month: "short", day: "numeric" });
const tabs = ["All", "Action Needed", "Approvals", "Finance", "Team", "Projects", "System"] as const;
type Tab = (typeof tabs)[number];

const appearance = {
  approval: { icon: CoinsIcon, color: "bg-[#2d2716] text-[#ffd32a]" },
  invoice: { icon: FileTextIcon, color: "bg-[#172636] text-[#77c7ff]" },
  team: { icon: UserPlusIcon, color: "bg-[#2a2033] text-[#d39aff]" },
  report: { icon: ChartBarIcon, color: "bg-[#102b25] text-[#41edcd]" },
  payment: { icon: CalendarBlankIcon, color: "bg-[#282034] text-[#cf9df6]" },
  system: { icon: GearIcon, color: "bg-[#282829] text-white/85" },
};
const panel = "min-w-0 rounded-[12px] border border-white/[0.09] bg-[#121313]";
const secondary = "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[9px] border border-white/[0.12] bg-[#191a1a] px-3 font-semibold text-white transition-colors hover:bg-[#242525] focus-visible:outline-2 focus-visible:outline-emerald-400 disabled:cursor-default disabled:opacity-50";
const primary = "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[9px] bg-[#08b977] px-4 font-semibold text-white transition-colors hover:bg-[#16a770] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-default disabled:opacity-55";

function matchesTab(item: OwnerNotification, tab: Tab) {
  switch (tab) {
    case "All": return true;
    case "Action Needed": return item.actionNeeded;
    case "Approvals": return item.kind === "approval";
    case "Finance": return item.kind === "invoice" || item.kind === "report" || item.kind === "payment";
    case "Team": return item.kind === "team";
    case "System": return item.kind === "system";
    case "Projects": return false;
  }
}

function dayGroup(occurredAt: string, now: Date) {
  const day = dayKey.format(new Date(occurredAt));
  if (day === dayKey.format(now)) return "Today";
  if (day === dayKey.format(new Date(+now - 86400000))) return "Yesterday";
  return "Earlier";
}

function formattedTime(occurredAt: string, group: string, withDay = false) {
  const date = new Date(occurredAt);
  const time = timeLabel.format(date).toUpperCase();
  if (group === "Today") return withDay ? `Today, ${time}` : time;
  return `${group === "Yesterday" ? group : dateLabel.format(date)}, ${time}`;
}

function NotificationIcon({ kind, large = false }: { kind: OwnerNotification["kind"]; large?: boolean }) {
  const { icon: Icon, color } = appearance[kind];
  return (
    <span className={`grid shrink-0 place-items-center rounded-[11px] ${large ? "size-[54px]" : "size-11 sm:size-[50px]"} ${color}`}>
      <Icon aria-hidden="true" size={large ? 31 : 27} />
    </span>
  );
}

function DeclineExpenseDialog({ close, save, saving, error }: {
  close: () => void;
  save: (reason: string) => Promise<void>;
  saving: boolean;
  error: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reason.trim()) void save(reason.trim());
  }

  return (
    <dialog ref={ref} aria-labelledby="decline-expense-title" className="m-auto w-[min(460px,calc(100%-2rem))] rounded-xl border border-white/15 bg-[#181919] p-5 text-white backdrop:bg-black/70" onCancel={(event) => {
      event.preventDefault();
      if (!saving) close();
    }}>
      <form onSubmit={submit} className="space-y-4">
        <h2 id="decline-expense-title" className="text-xl font-semibold">Decline expense</h2>
        <label className="grid gap-2 text-sm">
          Reason for declining
          <textarea value={reason} onChange={(event) => setReason(event.currentTarget.value)} required maxLength={500} rows={4} className="w-full rounded-lg border border-white/15 bg-[#202121] p-2.5 outline-none focus:border-emerald-400" />
        </label>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={secondary} onClick={close} disabled={saving}>Cancel</button>
          <button type="submit" className={secondary} disabled={saving || !reason.trim()}>{saving ? "Saving…" : "Decline Expense"}</button>
        </div>
      </form>
    </dialog>
  );
}

export default function OwnerNotificationsPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const base = `/${encodeURIComponent(orgSlug)}/owner`;
  const { items, loading, saving, error, unreadCount, markRead, review, refresh } = useOwnerInbox();
  const [tab, setTab] = useState<Tab>("All");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [decliningId, setDecliningId] = useState<string>();
  const options = useRef<HTMLDetailsElement>(null);
  const visible = items.filter((item) => matchesTab(item, tab) && (!unreadOnly || !item.read));
  const selected = visible.find(({ id }) => id === selectedId) ?? visible[0];
  const actionCount = items.filter(({ actionNeeded }) => actionNeeded).length;
  const now = new Date();
  const groups = ["Today", "Yesterday", "Earlier"].map((title) => ({
    title, items: visible.filter(({ occurredAt }) => dayGroup(occurredAt, now) === title),
  }));

  async function decide(id: string, reason?: string) {
    if (await review(id, reason ? { status: "Rejected", reason } : { status: "Approved" })) {
      setDecliningId(undefined);
      await refreshWorkspace();
    }
  }

  return (
    <section className="w-full min-w-0 px-3 pb-8 pt-2 sm:px-[22px]">
      <OwnerNavbar activePage="Notifications" title={null} breadcrumbs={false} headerLabel={null} />
      <div className="[font-family:'Arial_Narrow','Roboto_Condensed',Arial,sans-serif]">
        <div className="mb-8 flex items-center gap-4 sm:mb-10 lg:-mt-4">
          <BellIcon size={34} aria-hidden="true" className="ml-1 shrink-0" />
          <div>
            <h1 className="text-[30px] font-bold leading-tight tracking-[-0.025em]">Notifications</h1>
            <p className="mt-1 text-[15px] text-white/75">Stay updated on approvals, finances, team activities, and key business events.</p>
          </div>
        </div>

        <div className="mb-[29px] flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Filter notifications" className="flex min-w-0 max-w-full items-center gap-1 overflow-x-auto rounded-[10px] border border-white/[0.09] bg-[#111212]">
            {tabs.map((name) => (
              <button
                type="button"
                key={name}
                aria-pressed={tab === name}
                onClick={() => setTab(name)}
                className={`inline-flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-[9px] px-3.5 text-[15px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-400 sm:px-[18px] ${tab === name ? "bg-[#08b977] font-semibold text-white" : "text-white/90 hover:bg-white/[0.07]"}`}
              >
                {name}
                {name === "Action Needed" && actionCount > 0 && <span className="-mt-3 grid min-w-5 place-items-center rounded-full bg-[#aa454b] px-1 text-[11px] font-semibold text-white">{actionCount}</span>}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button type="button" className={`${secondary} text-[14px]`} disabled={!unreadCount || saving} onClick={() => void markRead()}>
              <CheckIcon size={18} aria-hidden="true" />Mark all as read
            </button>
            <details ref={options} className="relative">
              <summary aria-label="Notification options" className={`${secondary} w-10 list-none px-0 [&::-webkit-details-marker]:hidden`}>
                <DotsThreeVerticalIcon size={20} weight="bold" aria-hidden="true" />
              </summary>
              <div className="absolute right-0 top-full z-30 mt-2 w-44 rounded-lg border border-white/15 bg-[#1c1d1d] p-1 text-sm shadow-xl">
                <button type="button" className="w-full rounded px-2 py-2 text-left hover:bg-white/[0.08]" onClick={() => { setUnreadOnly(!unreadOnly); if (options.current) options.current.open = false; }}>
                  {unreadOnly ? "Show all read states" : "Show unread only"}
                </button>
                <button type="button" className="w-full rounded px-2 py-2 text-left hover:bg-white/[0.08]" onClick={() => { if (options.current) options.current.open = false; void refresh(); }}>Refresh notifications</button>
              </div>
            </details>
          </div>
        </div>

        {unreadOnly && <button type="button" onClick={() => setUnreadOnly(false)} className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#12382c] px-3 py-1 text-sm text-emerald-200">Unread only <XIcon size={14} aria-hidden="true" /></button>}
        {error && !decliningId && (
          <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-400/25 bg-red-500/10 p-3 text-sm text-red-200">
            {error}<button type="button" onClick={() => void refresh()} className="underline">Refresh</button>
          </div>
        )}
        <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.37fr)_minmax(0,1fr)]">
          <section aria-label="Notification stream" className={`${panel} px-2 pb-2 pt-2.5 lg:min-h-[480px]`}>
            {loading && <p role="status" className="p-6 text-white/65">Loading notifications…</p>}
            {!loading && !visible.length && <p className="p-6 text-white/65">{error ? "The notification stream is unavailable." : tab === "All" && !unreadOnly ? "You’re all caught up." : "No notifications match this filter."}</p>}
            {groups.filter((group) => group.items.length > 0).map((group) => (
              <div key={group.title} className="mb-2 last:mb-0">
                <h2 className="px-1.5 pb-1.5 text-[17px] font-semibold">{group.title}</h2>
                <ul>
                  {group.items.map((item) => {
                    const active = item.id === selected?.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedId(item.id);
                            if (!item.read && !saving && !unreadOnly) void markRead([item.id]);
                          }}
                          className={`flex w-full min-w-0 items-start gap-3 border px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-400 sm:gap-[18px] ${active ? "rounded-[9px] border-[#0bb47a] bg-[#102b22]" : "border-transparent border-b-white/[0.08] hover:bg-white/[0.04]"}`}
                        >
                          <NotificationIcon kind={item.kind} />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                              <span className="text-[15px] font-semibold">{item.title}</span>
                              <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap pt-0.5 text-[12px] text-white/70">
                                {formattedTime(item.occurredAt, group.title)}
                                {!item.read && <span className="size-2.5 rounded-full bg-[#20cc82]" aria-label="Unread" />}
                              </span>
                            </span>
                            <span className="mt-0.5 block break-words text-[14px] leading-5 text-white/75">{item.description}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>

          <section aria-label="Notification details" className={`${panel} p-4 sm:p-[18px]`}>
            {selected ? (
              <>
                <div className="flex flex-wrap items-start gap-[13px] border-b border-white/[0.06] pb-4">
                  <NotificationIcon kind={selected.kind} large />
                  <div className="min-w-0 flex-1">
                    <h2 className="break-words text-xl font-semibold">{selected.title}</h2>
                    <p className="mt-1 text-sm text-white/70">{formattedTime(selected.occurredAt, dayGroup(selected.occurredAt, now), true)}</p>
                  </div>
                  {selected.actionNeeded && <span className="rounded-full bg-[#351e20] px-2.5 py-1 text-xs font-medium text-[#f0a6a2]">Action Needed</span>}
                  {selected.decision && <span className={`rounded-full px-2.5 py-1 text-xs ${selected.decision === "Approved" ? "bg-[#143a2e] text-emerald-200" : "bg-[#351e20] text-red-200"}`}>{selected.decision === "Rejected" ? "Declined" : selected.decision}</span>}
                </div>
                <p className="my-4 break-words text-[15px] text-white/90">{selected.message ?? selected.description}</p>
                {(selected.fields?.length || selected.receipt) && (
                  <dl className="overflow-hidden rounded-[10px] border border-white/[0.08] bg-[#181919] text-[14px]">
                    {selected.fields?.map(({ label, value }) => (
                      <div key={label} className="grid grid-cols-[minmax(0,0.65fr)_minmax(0,1fr)] gap-3 border-b border-white/[0.08] px-3.5 py-2.5 last:border-b-0">
                        <dt className="text-white/65">{label}</dt><dd className="break-words">{value}</dd>
                      </div>
                    ))}
                    {selected.receipt && (
                      <div className="grid grid-cols-[minmax(0,0.65fr)_minmax(0,1fr)] items-center gap-3 px-3.5 py-2.5">
                        <dt className="text-white/65">Attachment</dt>
                        <dd className="flex min-w-0 items-center gap-2">
                          <FileTextIcon size={17} aria-hidden="true" className="shrink-0" />
                          <span className="min-w-0 flex-1 break-all">{selected.receipt.name} <span className="text-white/65">({Math.max(1, Math.round(selected.receipt.size / 1024))} KB)</span></span>
                          <a href={`/api/founder${ownerInboxPath(orgSlug)}/${selected.id}/receipt`} aria-label="Download expense attachment" className="grid size-8 shrink-0 place-items-center rounded-md border border-white/10 hover:bg-white/10"><DownloadSimpleIcon size={16} aria-hidden="true" /></a>
                        </dd>
                      </div>
                    )}
                  </dl>
                )}
                <div className="mt-6 flex flex-wrap gap-2.5">
                  {selected.kind === "approval" && selected.actionNeeded && (
                    <>
                      <button type="button" className={`${primary} grow text-[14px]`} disabled={saving} onClick={() => void decide(selected.id)}><CheckIcon size={19} aria-hidden="true" />Approve</button>
                      <button type="button" className={`${secondary} h-11 grow text-[14px]`} disabled={saving} onClick={() => setDecliningId(selected.id)}><XIcon size={18} aria-hidden="true" />Decline</button>
                    </>
                  )}
                  {selected.link && <Link href={`${base}/${selected.link}`} className={`${secondary} h-11 grow text-[14px]`}>View Details <ArrowSquareOutIcon size={16} aria-hidden="true" /></Link>}
                  {unreadOnly && !selected.read && <button type="button" className={`${secondary} h-11 grow text-[14px]`} disabled={saving} onClick={() => void markRead([selected.id])}>Mark as read</button>}
                </div>
              </>
            ) : (
              <p className="text-sm text-white/60">{loading ? "Loading details…" : "Select a notification to see its details."}</p>
            )}
          </section>
        </div>
      </div>
      {decliningId && <DeclineExpenseDialog close={() => setDecliningId(undefined)} save={(reason) => decide(decliningId, reason)} saving={saving} error={error} />}
    </section>
  );
}
