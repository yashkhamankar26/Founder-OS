"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowClockwiseIcon, ArrowRightIcon, CalendarBlankIcon, CaretDownIcon, CheckCircleIcon,
  PauseCircleIcon, ClockCounterClockwiseIcon, ClockIcon, WarningCircleIcon, EyeIcon,
  FileTextIcon, FloppyDiskIcon, GearIcon, GlobeIcon, InfoIcon, LightningIcon, MoonIcon,
  PlayCircleIcon, PlusIcon, StackIcon, TrayIcon, UserIcon, UsersIcon, type Icon,
} from "@phosphor-icons/react";
import { OwnerNavbar } from "@/components/layouts/owner-workspace-navigation";
import { api, errorMessage } from "@/lib/api";

const names = {
  expense: "Expense approval and payment",
  collections: "Invoice collections",
  commitments: "Scheduled commitments",
  onboarding: "Employee onboarding",
  "cash-risk": "Cash-risk alerts",
  briefing: "Owner daily briefing",
  "weekly-report": "Weekly cash report",
};
type Template = keyof typeof names;
type Settings = {
  template: Template; version: number; enabled: boolean; timezone: string; hour: number; endHour: number;
  days: number[]; threshold: number; leadDays: number; waitDays: number; assignee?: string; fallback?: string;
};
type Item = { id: string; title: string; detail: string; date: string; link?: string; done?: boolean; template: Template };
type View = {
  owner: boolean; items: Item[];
  rules?: (Settings & { activatedAt: string; creator: string; lastScheduledDay?: string })[];
  members?: { id: string; name: string }[];
  workerAt?: string | null;
  workerOnline?: boolean;
  recentRunCount?: number;
  failedRunCount?: number;
  runs?: { id: string; template: Template; version: number; status: string; attempts: number; result?: string; finishedAt?: string }[];
};
const defaults = (template: Template): Settings => ({
  template, version: 0, enabled: false, timezone: "Asia/Kolkata", hour: 9, endHour: 18,
  days: template === "weekly-report" ? [1] : [1, 2, 3, 4, 5],
  threshold: 0, leadDays: 7, waitDays: 5,
});

const panel = "min-w-0 rounded-xl border border-[#35383b] bg-gradient-to-br from-[#191c20] to-[#141619]";
const button = "inline-flex h-8 shrink-0 items-center justify-center gap-2 rounded-lg border border-white/25 bg-[#121416] px-3 text-xs font-medium text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-emerald-400 disabled:opacity-50";
const primary = "inline-flex h-8 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#13c960] bg-gradient-to-b from-[#14d663] to-[#00a847] px-3 text-xs font-semibold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-emerald-400 disabled:opacity-50";
const field = "h-8 w-full min-w-0 rounded-md border border-[#55595d] bg-[#131517] px-3 text-xs text-white outline-none scheme-dark focus:border-emerald-400 disabled:opacity-50";
const panelAction = button + " border-[#2f9856] bg-[#102e1d] hover:bg-[#1a472b]";
const check = "size-4 shrink-0 accent-[#0bcd5a]";

function IconTile({ icon: Symbol, green = false, size = "size-10" }: { icon: Icon; green?: boolean; size?: string }) {
  return <span className={`grid ${size} shrink-0 place-items-center rounded-xl ${green ? "bg-[#123c23] text-[#ddffea]" : "bg-gradient-to-br from-[#373a3d] to-[#2a2c2f] text-white/90"}`}>
    <Symbol size={24} aria-hidden="true" />
  </span>;
}

function AutomationMetric({ label, value, icon, green, children }: {
  label: ReactNode; value: number; icon: Icon; green?: boolean; children?: ReactNode;
}) {
  return <article className={panel + " flex min-h-[76px] items-center gap-3 px-4 py-3"}>
    <IconTile icon={icon} green={green} size="size-11" />
    <div className="min-w-0 flex-1">
      <p className="text-xs text-white/85">{label}</p>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <strong className="text-[25px] leading-tight tabular-nums">{value}</strong>
        {children}
      </div>
    </div>
  </article>;
}

function SelectControl({ children, icon: Symbol }: { children: ReactNode; icon?: Icon }) {
  return <span className="relative block">
    {Symbol && <Symbol className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/75" size={15} aria-hidden="true" />}
    {children}
    <CaretDownIcon className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-white/80" size={13} aria-hidden="true" />
  </span>;
}

export default function AutomationCentre({ role }: { role: "owner" | "admin" | "finance" | "employee" }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const workspace = "/" + encodeURIComponent(orgSlug);
  const endpoint = "/workspaces" + workspace + "/automations";
  const [view, setView] = useState<View>();
  const [settings, setSettings] = useState<Settings>(defaults("expense"));
  const [preview, setPreview] = useState<Item[]>();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [failedOnly, setFailedOnly] = useState(false);
  const [showAssignments, setShowAssignments] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const templateField = useRef<HTMLSelectElement>(null);
  const history = useRef<HTMLElement>(null);

  function select(template: Template, data: View) {
    const saved = data.rules?.find((row) => row.template === template);
    if (!saved) { setSettings(defaults(template)); return; }
    const { template: selected, version, enabled, timezone, hour, endHour, days, threshold, leadDays, waitDays, assignee, fallback } = saved;
    setSettings({ template: selected, version, enabled, timezone, hour, endHour, days, threshold, leadDays, waitDays, assignee, fallback });
  }
  useEffect(() => {
    let ignore = false;
    void api<View>(endpoint).then((data) => {
      if (!ignore) { setView(data); select("expense", data); }
    }, (error) => { if (!ignore) setFailure(errorMessage(error)); });
    return () => { ignore = true; };
  }, [endpoint]);

  async function perform(kind: "preview" | "rules" | "complete" | "refresh", itemId?: string) {
    setBusy(true);
    setFailure("");
    setNotice("");
    try {
      if (kind === "preview") setPreview((await api<{ items: Item[] }>(endpoint + "/preview", "POST", settings)).items);
      else {
        if (kind === "rules") await api(endpoint + "/rules", "POST", settings);
        if (kind === "complete" && itemId) await api(endpoint + "/items/" + encodeURIComponent(itemId) + "/complete", "POST");
        const data = await api<View>(endpoint);
        setView(data);
        select(settings.template, data);
        setPreview(undefined);
        if (kind !== "refresh") setNotice(kind === "rules" ? "Automation settings saved." : "Checklist item completed.");
      }
    } catch (error) { setFailure(errorMessage(error)); }
    finally { setBusy(false); }
  }
  function openPath(path: string) {
    if (path.startsWith("report:")) return "/api/founder/workspaces" + workspace + "/reports/" + encodeURIComponent(path.slice(7)) + "/download";
    if (path.startsWith("collections") && role === "admin") return workspace + "/admin/" + path;
    if (path.startsWith("cash-flow/forecast") && role === "owner") return workspace + "/owner/cash-planning" + (path.includes("#") ? "#scheduled" : "");
    return workspace + "/" + role + "/" + path;
  }
  const noticeItems = view?.items ?? [];
  const runs = view?.runs?.filter((row) => !failedOnly || row.status === "Failed") ?? [];
  const remaining = noticeItems.filter((item) => !item.done);
  const activeRules = view?.rules?.filter((rule) => rule.enabled).length ?? 0;
  const pausedRules = (view?.rules?.length ?? 0) - activeRules;

  function createRule() {
    if (!view) return;
    const next = (Object.keys(names) as Template[]).find((template) => !view.rules?.some((rule) => rule.template === template));
    if (next) select(next, view);
    setPreview(undefined);
    templateField.current?.focus();
  }

  return <section className="min-w-0 space-y-3.5 px-2.5 pb-4 pt-1.5 text-white sm:px-3">
    {role === "owner" && <OwnerNavbar activePage="Automation Centre" title={null} breadcrumbs />}
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-4">
        <IconTile icon={LightningIcon} green size="size-12" />
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight">{role === "owner" ? "Automation Centre" : "Automation Inbox"}</h1>
          <p className="mt-0.5 text-xs text-white/80">{role === "owner" ? "Review assigned tasks and organization workflows." : "Review and complete workflow items assigned to you."}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="button" className={button} disabled={busy} onClick={() => void perform("refresh")}>
          <ArrowClockwiseIcon size={16} aria-hidden="true" /> Refresh
        </button>
        {view?.owner && <button type="button" className={primary} disabled={busy} onClick={createRule}>
          <PlusIcon size={17} aria-hidden="true" /> Create Rule
        </button>}
      </div>
    </header>
    {failure && <p role="alert" className="rounded-lg border border-red-400/25 bg-red-500/15 p-3 text-sm text-red-200">{failure}</p>}
    {notice && <p role="status" className="text-sm text-emerald-200">{notice}</p>}
    {!view && !failure && <p role="status" className={panel + " p-4 text-sm text-white/70"}>Loading automations…</p>}
    {view?.owner ? (
      <div className="grid grid-cols-1 gap-3 min-[460px]:grid-cols-2 min-[1000px]:grid-cols-4">
        <AutomationMetric label="Active Workflows" value={activeRules} icon={GearIcon}>
          <span className="rounded-full border border-green-400/20 bg-[#124728] px-2.5 py-0.5 text-[10px] text-green-200">Running</span>
        </AutomationMetric>
        <AutomationMetric label="Paused Workflows" value={pausedRules} icon={PauseCircleIcon}>
          <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] text-white/85">Paused</span>
        </AutomationMetric>
        <AutomationMetric label={<>Total Runs <span className="whitespace-nowrap text-white/60">(30 Days)</span></>} value={view.recentRunCount ?? 0} icon={CheckCircleIcon} green />
        <AutomationMetric label="Failed Runs" value={view.failedRunCount ?? 0} icon={WarningCircleIcon}>
          <button type="button" className="rounded-md border border-white/45 bg-white/10 px-3 py-0.5 text-[10px] hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-emerald-400"
            onClick={() => { setFailedOnly(true); setShowLogs(true); history.current?.focus(); }}>
            View<span className="sr-only"> failed runs</span>
          </button>
        </AutomationMetric>
      </div>
    ) : view && (
      <div className="grid gap-3 sm:grid-cols-3">
        <AutomationMetric label="Assigned Items" value={noticeItems.length} icon={TrayIcon} />
        <AutomationMetric label="Open Items" value={remaining.length} icon={ClockIcon} />
        <AutomationMetric label="Completed Items" value={noticeItems.length - remaining.length} icon={CheckCircleIcon} green />
      </div>
    )}
    {view?.owner && (
      <form className={panel + " space-y-2.5 px-4 py-3"} onSubmit={(event) => { event.preventDefault(); void perform("rules"); }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <IconTile icon={StackIcon} />
            <div>
              <h2 className="text-base font-semibold leading-tight">Template Settings</h2>
              <p className="mt-0.5 text-xs text-white/75">Configure an automation workflow for {names[settings.template].toLowerCase()}.</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-[11px]">
            <span>Automation Worker</span>
            <span title={view.workerAt ? `Last check-in: ${new Date(view.workerAt).toLocaleString()}` : undefined}
              className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1 ${view.workerOnline ? "border-green-400/25 bg-[#102f20]" : "border-white/20 bg-white/[.04] text-white/70"}`}>
              <span className={`size-1.5 rounded-full ${view.workerOnline ? "bg-green-400" : "bg-white/40"}`} aria-hidden="true" />
              {view.workerOnline ? "Checked in" : view.workerAt ? "Check-in overdue" : "Awaiting check-in"}
            </span>
          </div>
        </div>
        <fieldset disabled={busy} className="space-y-2.5 rounded-xl border border-[#3b3e42] p-3.5">
          <legend className="sr-only">Automation rule settings</legend>
          <div className="grid gap-x-5 gap-y-2 sm:grid-cols-3">
            <label className="grid min-w-0 gap-1 text-xs">Template
              <SelectControl icon={FileTextIcon}>
                <select ref={templateField} className={field + " appearance-none pl-9 pr-8"} value={settings.template}
                  onChange={(event) => { select(event.target.value as Template, view); setPreview(undefined); }}>
                  {Object.entries(names).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
                </select>
              </SelectControl>
            </label>
            <label className="grid min-w-0 gap-1 text-xs">IANA Timezone
              <span className="relative block">
                <GlobeIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" size={15} aria-hidden="true" />
                <input className={field + " pl-9"} value={settings.timezone} required
                  onChange={(event) => setSettings({ ...settings, timezone: event.target.value })} />
              </span>
            </label>
            <label className="grid min-w-0 gap-1 text-xs">Status
              <SelectControl icon={PlayCircleIcon}>
                <select className={field + " appearance-none pl-9 pr-8"} value={settings.enabled ? "enabled" : "paused"}
                  onChange={(event) => setSettings({ ...settings, enabled: event.target.value === "enabled" })}>
                  <option value="paused">Paused</option><option value="enabled">Enabled</option>
                </select>
              </SelectControl>
            </label>
            {([
              { key: "hour", name: "Start Hour", icon: ClockIcon, min: 0, max: 23, show: true },
              { key: "endHour", name: "Quiet Hours Begin", icon: MoonIcon, min: 1, max: 24, show: true },
              { key: "leadDays", name: "Days Before Due", icon: CalendarBlankIcon, min: 0, max: 30, show: ["collections", "commitments"].includes(settings.template) },
              { key: "waitDays", name: "Escalate After (Days)", icon: CalendarBlankIcon, min: 1, max: 30, show: ["collections", "expense"].includes(settings.template) },
              { key: "threshold", name: "Cash Threshold (INR)", icon: WarningCircleIcon, min: 0, max: 1e12, show: settings.template === "cash-risk" },
            ] as const).filter(({ show }) => show).map(({ key, name, icon: Symbol, min, max }) => (
              <label key={key} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1 text-xs">
                <Symbol size={17} className="text-white/85" aria-hidden="true" /><span>{name}</span>
                <span className="relative col-start-2">
                  {key === "hour" || key === "endHour" ? <SelectControl>
                    <select className={field + " appearance-none pr-8"} value={settings[key]} onChange={(event) => setSettings({ ...settings, [key]: Number(event.target.value) })}>
                      {Array.from({ length: max - min + 1 }, (_, index) => min + index).map((hour) =>
                        <option key={hour} value={hour}>{String(hour).padStart(2, "0")}:00</option>)}
                    </select>
                  </SelectControl> : (
                    <input type="number" min={min} max={max} step={key === "threshold" ? "0.01" : "1"} className={field}
                      value={settings[key]} onChange={(event) => setSettings({ ...settings, [key]: Number(event.target.value) })} required />
                  )}
                </span>
              </label>
            ))}
          </div>
          <div className="grid gap-x-5 gap-y-2 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
            {([{ key: "assignee", name: "Preferred Assignee", icon: UserIcon }, { key: "fallback", name: "Fallback Assignee", icon: UsersIcon }] as const)
              .map(({ key, name, icon: Symbol }) => <label key={key} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1 text-xs">
                <Symbol size={17} aria-hidden="true" /><span>{name}</span>
                <span className="col-start-2">
                  <SelectControl>
                    <select className={field + " appearance-none pr-8"} value={settings[key] ?? ""} onChange={(event) =>
                      setSettings({ ...settings, [key]: event.target.value || undefined })}>
                      <option value="">Choose automatically</option>
                      {view.members?.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                    </select>
                  </SelectControl>
                </span>
              </label>)}
          </div>
          <fieldset className="min-w-0">
            <legend className="mb-1.5 flex items-center gap-2 text-xs">
              <CalendarBlankIcon size={17} aria-hidden="true" />{settings.template === "weekly-report" ? "Report Day" : "Working Days"}
            </legend>
            <div className="flex flex-wrap gap-x-4 gap-y-2 pl-6 text-xs">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label, day) => (
                <label key={label} className="flex cursor-pointer items-center gap-1.5">
                  <input className={check} type={settings.template === "weekly-report" ? "radio" : "checkbox"} name={settings.template === "weekly-report" ? "report-day" : undefined}
                    checked={settings.days.includes(day)} onChange={(event) => setSettings({ ...settings,
                      days: settings.template === "weekly-report" ? [day] : event.target.checked ? [...settings.days, day] : settings.days.filter((value) => value !== day),
                    })} />{label}
                </label>
              ))}
            </div>
          </fieldset>
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <p className="flex min-h-8 max-w-[72%] items-center gap-2.5 rounded-lg border border-white/25 bg-[#24272c] px-3 py-1.5 text-[11px] text-white/90 max-lg:max-w-none">
            <InfoIcon size={17} className="shrink-0" aria-hidden="true" /> Saving a paused or edited rule cancels its previous queued runs. External messages require review in Collections.
          </p>
          <div className="ml-auto flex flex-wrap gap-2.5">
            <button type="button" className={button} disabled={busy} onClick={() => void perform("preview")}><EyeIcon size={17} aria-hidden="true" /> Preview</button>
            <button className={primary} disabled={busy}><FloppyDiskIcon size={17} aria-hidden="true" /> Save Rule</button>
          </div>
        </div>
        {preview && <div className="space-y-1 border-t border-white/10 pt-3 text-xs" aria-live="polite">
          <h3 className="font-semibold">Preview · {preview.length} matching items</h3>
          {preview.map((row) => <p key={row.id}>{row.title} · {row.detail}</p>)}
        </div>}
      </form>
    )}
    {view && <div className={`grid gap-3 ${view.owner ? "lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)]" : ""}`}>
      <section className={panel + " flex min-h-[128px] flex-col gap-2 p-3.5"} aria-labelledby="automation-assignments">
        <div className="flex items-center gap-3">
          <IconTile icon={UserIcon} />
          <div>
            <h2 id="automation-assignments" className="text-sm font-semibold">Assigned to Me</h2>
            <p className="mt-1 text-[11px] text-white/70">{noticeItems.length ? `${remaining.length} open · ${noticeItems.length} assigned` : "No workflow items are assigned to you."}</p>
          </div>
        </div>
        {!noticeItems.length && <TrayIcon size={34} className="mx-auto text-white/30" aria-hidden="true" />}
        <div id="automation-assignment-items" hidden={!showAssignments && !noticeItems.length} className="space-y-2">
          {!noticeItems.length && showAssignments && <p className="text-center text-xs text-white/60">New assignments will appear here.</p>}
          {noticeItems.slice(0, showAssignments ? undefined : 3).map((row) => <article key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
            <div><h3 className="text-sm font-medium">{row.title}</h3><p className="text-xs text-white/65">{row.date} · {row.detail}</p></div>
            <div className="flex flex-wrap items-center gap-2">
              {row.link && <Link className={button} href={openPath(row.link)}>Open</Link>}
              {row.template === "onboarding" && (row.done ? <span className="text-xs text-emerald-300">Completed</span>
                : <button className={button} disabled={busy} onClick={() => void perform("complete", row.id)}>Mark complete</button>)}
            </div>
          </article>)}
        </div>
        <button type="button" className={panelAction + " mx-auto mt-auto h-7"} aria-expanded={showAssignments} aria-controls="automation-assignment-items" onClick={() => setShowAssignments((value) => !value)}>
          {showAssignments ? "Show Assignment Summary" : "View All Assignments"} <ArrowRightIcon size={14} aria-hidden="true" />
        </button>
      </section>
      {view.owner && <section ref={history} tabIndex={-1} className={panel + " flex min-h-[128px] flex-col gap-2 p-3.5 focus:outline-2 focus:outline-emerald-400"} aria-labelledby="automation-history">
        <div className="flex flex-wrap justify-between gap-2">
          <div className="flex items-center gap-3">
            <IconTile icon={ClockCounterClockwiseIcon} />
            <div>
              <h2 id="automation-history" className="text-sm font-semibold">Run History</h2>
              <p className="mt-1 text-[11px] text-white/70">{runs.length ? `${runs.length} recent runs` : "No matching runs yet."}</p>
            </div>
          </div>
          <label className="flex items-center gap-2 self-start text-xs"><input type="checkbox" className={check} checked={failedOnly} onChange={(event) => setFailedOnly(event.target.checked)} /> Failed runs only</label>
        </div>
        <div id="automation-run-logs" hidden={!showLogs && !runs.length} className="space-y-2">
          {runs.slice(0, showLogs ? undefined : 3).map((row) => <div key={row.id} className="border-t border-white/10 pt-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <p>{names[row.template]} · v{row.version} · {row.attempts} attempts</p>
              <span className={row.status === "Failed" ? "text-red-200" : row.status === "Succeeded" ? "text-green-200" : "text-white/70"}>{row.status}</span>
            </div>
            {row.result && <p className="mt-1 text-[11px] text-white/65">{row.result}</p>}
            {showLogs && row.finishedAt && <time dateTime={row.finishedAt} className="mt-1 block text-[11px] text-white/55">{new Date(row.finishedAt).toLocaleString()}</time>}
          </div>)}
          {!runs.length && showLogs && <p className="text-center text-xs text-white/60">Run logs will appear here when the worker processes a rule.</p>}
        </div>
        <button type="button" className={panelAction + " mx-auto mt-auto h-7"} aria-expanded={showLogs} aria-controls="automation-run-logs" onClick={() => setShowLogs((value) => !value)}>
          <FileTextIcon size={15} aria-hidden="true" /> {showLogs ? "Show Run Summary" : "View Run Logs"} <ArrowRightIcon size={14} aria-hidden="true" />
        </button>
      </section>}
    </div>}
  </section>;
}
