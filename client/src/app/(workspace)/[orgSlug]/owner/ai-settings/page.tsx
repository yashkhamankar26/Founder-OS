"use client";

import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  RobotIcon, UserIcon, ShieldCheckIcon, LightningIcon, ChartBarIcon, ChatDotsIcon,
  SparkleIcon, FloppyDiskIcon, PaperPlaneTiltIcon, FileTextIcon, CheckCircleIcon,
  CalendarBlankIcon, DatabaseIcon, CrownIcon, UsersIcon, type Icon,
} from "@phosphor-icons/react";
import { OwnerNavbar } from "@/components/layouts/owner-workspace-navigation";
import { Avatar } from "@/components/ui/avatar";
import { api, errorMessage } from "@/lib/api";

const roles = { owner: "Owner", admin: "Admin", finance: "Finance Manager", employee: "Employee", custom: "Custom roles" };
const areas = { finance: "Finance", expenses: "Expenses", invoices: "Invoices", customers: "Customers", hr: "HR", projects: "Projects" };
const actions = {
  drafts: [FileTextIcon, "Create drafts", "Receipt drafts and payment reminders."],
  tasks: [CheckCircleIcon, "Create tasks", "Propose expense and onboarding workflows."],
  reports: [ChartBarIcon, "Generate reports", "Propose weekly cash reports."],
  reminders: [CalendarBlankIcon, "Set reminders", "Propose collection and cash alerts."],
  data: [DatabaseIcon, "Read company data", "Use authorized business records in answers."],
} as const;
type Area = keyof typeof areas;
type Role = keyof typeof roles;
type Settings = {
  name: string; enabled: boolean; monthlyRequests: number; behaviour: string;
  roles: Record<Role, Record<Area | "enabled", boolean>>;
  tools: Record<keyof typeof actions, boolean>;
};
type View = {
  settings: Settings; defaults: Settings; requests: number; tokens: number;
  members: { name: string; role: string; avatar: string; tokens: number }[];
};
const card = "min-w-0 rounded-xl border border-[#363a3e] bg-gradient-to-br from-[#191c1f] to-[#101315] p-4";
const input = "min-w-0 w-full rounded-[9px] border border-[#474c50] bg-[#101315] px-3 py-2 text-sm text-white outline-none scheme-dark focus:border-green-400";
const primary = "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-green-500 bg-[#04ac40] px-4 py-2 text-sm font-semibold text-white hover:bg-[#08bd49] disabled:opacity-50";
const number = (value: number) => value.toLocaleString("en-IN");

function Heading({ icon: Symbol, title, children }: { icon: Icon; title: string; children: ReactNode }) {
  return <div className="flex items-center gap-3">
    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#34383c] to-[#222629]"><Symbol size={29} aria-hidden="true" /></span>
    <div><h2 className="text-lg font-semibold leading-tight">{title}</h2><p className="mt-1 text-[13px] text-white/80">{children}</p></div>
  </div>;
}

function Switch({ label, checked, change, large }: { label: string; checked: boolean; change: (value: boolean) => void; large?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => change(!checked)}
    className={`relative shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-green-400 ${large ? "h-7 w-14" : "h-5 w-9"} ${checked ? "bg-[#00d451]" : "bg-[#44494c]"}`}>
    <span className={`absolute left-0.5 top-0.5 rounded-full bg-white transition-transform ${large ? "size-6" : "size-4"} ${checked ? large ? "translate-x-7" : "translate-x-4" : ""}`} />
  </button>;
}

export default function AiSettingsPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const root = "/" + encodeURIComponent(orgSlug);
  const endpoint = "/workspaces" + root + "/ai/settings";
  const [view, setView] = useState<View>();
  const [form, setForm] = useState<Settings>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [consent, setConsent] = useState(false);
  useEffect(() => {
    let active = true;
    void api<View>(endpoint).then((data) => {
      if (active) { setView(data); setForm(data.settings); }
    }).catch((failure) => { if (active) setError(errorMessage(failure)); });
    return () => { active = false; };
  }, [endpoint]);
  async function run(test: boolean) {
    if (busy || !form) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (test) {
        setAnswer("");
        const result = await api<{ text: string }>(endpoint + "/test", "POST", { prompt, consent });
        setAnswer(result.text);
      } else {
        await api(endpoint, "PATCH", form);
        setNotice("AI settings saved.");
      }
      const data = await api<View>(endpoint);
      setView(data);
      if (!test) setForm(data.settings);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  const percent = view ? Math.round(view.requests / view.settings.monthlyRequests * 100) : 0;
  const unassigned = view ? Math.max(0, view.tokens - view.members.reduce((sum, row) => sum + row.tokens, 0)) : 0;
  return <section className="space-y-4 bg-[#0b0d0f] px-4 pb-6 pt-1 text-white lg:px-5">
    <OwnerNavbar title={null} activePage="AI Assistant" activePageHref={root + "/owner/ai"} breadcrumbExtra="AI Settings" breadcrumbs />
    <header className="flex items-center gap-4">
      <span className="grid size-16 shrink-0 place-items-center rounded-2xl border border-green-600/50 bg-[#07331c]"><SparkleIcon size={34} aria-hidden="true" /></span>
      <div><h1 className="text-[28px] font-bold tracking-tight">AI Settings</h1>
        <p className="text-sm text-white/85">Customize your AI assistant, define its behaviour, and control access to your company data.</p></div>
    </header>
    {error && <p role="alert" className="rounded-lg bg-red-950 p-3 text-sm text-red-100">{error}</p>}
    {notice && <p role="status" className="text-sm text-green-300">{notice}</p>}
    {!view && !error && <p role="status">Loading AI settings…</p>}
    {view && form && <>
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <legend className="sr-only">Workspace AI controls</legend>
        <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
          <section className={card + " space-y-3"}>
            <Heading icon={RobotIcon} title="AI Assistant">Configure the core settings for your workspace AI.</Heading>
            <div className="flex items-center gap-4 rounded-xl border border-white/15 bg-white/[.035] p-4">
              <Switch large label="Enable AI Assistant" checked={form.enabled} change={(enabled) => setForm({ ...form, enabled })} />
              <div><h3 className="font-semibold">Enable AI Assistant</h3><p className="text-xs text-white/75">Turn on AI for this workspace (powered by Gemini).</p></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">Assistant Name<input className={input} value={form.name} maxLength={60} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
              <label className="space-y-1.5 text-sm font-medium">AI Model<select className={input} disabled><option>Google Gemini</option></select></label>
            </div>
          </section>
          <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Heading icon={UserIcon} title="AI Personality & Role">Define how the AI should behave and respond.</Heading>
              <select aria-label="Use Template" className={input + " max-w-36"} value="" onChange={(event) => setForm({ ...form, behaviour: event.target.value })}>
                <option value="" disabled>Use Template</option>
                <option value={view.defaults.behaviour}>Business advisor</option>
                <option value="Explain cash movements, outstanding balances and risks using verified amounts. Prioritize actionable next steps.">Finance advisor</option>
                <option value="Give concise answers in simple language and explain unfamiliar terms.">Concise assistant</option>
              </select>
            </div>
            <div className="mt-3 space-y-2 rounded-xl border border-white/10 bg-white/[.025] p-3">
              <label className="block text-sm font-medium">Assistant Behaviour (System Prompt)
                <textarea rows={4} className={input + " mt-2 block resize-y leading-snug"} maxLength={2000} value={form.behaviour} onChange={(event) => setForm({ ...form, behaviour: event.target.value })} />
              </label>
              <div className="flex flex-wrap justify-end gap-3 text-sm">
                <button type="button" onClick={() => setForm({ ...form, behaviour: view.defaults.behaviour })}>Reset to default</button>
                <button type="button" className={primary} onClick={() => void run(false)}><FloppyDiskIcon size={20} /> Save Changes</button>
              </div>
            </div>
          </section>
        </div>
        <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
          <section className={card}>
            <Heading icon={ShieldCheckIcon} title="Data Access & Role Permissions">Control which roles can use AI and what company data they can access.</Heading>
            <div className="mt-3 overflow-x-auto rounded-lg border border-white/10">
              <table className="w-full min-w-[690px] text-left text-xs">
                <thead><tr className="bg-white/[.025]"><th className="p-3">Role</th><th className="p-3">Use AI</th><th className="p-3">Accessible Company Data</th></tr></thead>
                <tbody>{(Object.keys(roles) as Role[]).map((role) => {
                  const Symbol = { owner: CrownIcon, admin: UsersIcon, finance: DatabaseIcon, employee: UserIcon, custom: ShieldCheckIcon }[role];
                  const update = (key: Area | "enabled", value: boolean) => setForm({ ...form, roles: { ...form.roles, [role]: { ...form.roles[role], [key]: value } } });
                  return <tr key={role} className="border-t border-white/10">
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium"><span className="flex items-center gap-2"><Symbol size={18} />{roles[role]}</span></th>
                    <td className="px-3"><Switch label={"Use AI for " + roles[role]} checked={form.roles[role].enabled} change={(value) => update("enabled", value)} /></td>
                    <td className="px-3"><div className="flex flex-wrap gap-3">
                      {(Object.keys(areas) as Area[]).map((key) => <label className="flex items-center gap-1 whitespace-nowrap" key={key}>
                        <input type="checkbox" className="size-4 accent-green-500 disabled:opacity-40" disabled={key === "projects" || (role === "employee" && key !== "expenses" && key !== "hr")}
                          checked={form.roles[role][key]} aria-label={roles[role] + " " + areas[key]} onChange={(event) => update(key, event.target.checked)} />
                        {areas[key]}{role === "employee" && (key === "expenses" || key === "hr") ? " (Own)" : ""}
                      </label>)}
                    </div></td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-white/60">Workspace permissions still apply. Projects are unavailable.</p>
          </section>
          <section className={card}>
            <Heading icon={LightningIcon} title="AI Tools & Actions">Choose what actions the AI can perform in your workspace.</Heading>
            {(Object.keys(actions) as (keyof typeof actions)[]).map((key) => {
              const [Symbol, title, description] = actions[key];
              return <div key={key} className="flex items-center gap-4 border-b border-white/10 px-1 py-2 last:border-b-0">
                <Symbol size={23} className="shrink-0" />
                <div className="flex-1"><h3 className="text-sm font-semibold">{title}</h3><p className="text-xs text-white/75">{description}</p></div>
                <Switch label={title} checked={form.tools[key]} change={(value) => setForm({ ...form, tools: { ...form.tools, [key]: value } })} />
              </div>;
            })}
          </section>
        </div>
        <div className="grid gap-4 xl:grid-cols-[1fr_1.1fr]">
          <section className={card}>
            <Heading icon={ChartBarIcon} title="Usage & Limits">Manage request limits and monitor usage.</Heading>
            <div className="mt-3 grid gap-4 rounded-lg border border-white/10 p-3 sm:grid-cols-[1fr_1.6fr]">
              <label className="text-xs font-semibold">Monthly request limit<input type="number" min={1} max={10000} className={input + " mt-2"} value={form.monthlyRequests} onChange={(event) => setForm({ ...form, monthlyRequests: Number(event.target.value) })} /></label>
              <div className="text-xs sm:border-l sm:border-white/15 sm:pl-5">
                <p className="font-semibold">This month’s usage</p>
                <p className="mt-1 text-sm">{number(view.requests)} / {number(view.settings.monthlyRequests)} requests</p>
                <div className="mt-2 flex items-center gap-3"><progress aria-label="Monthly requests" className="h-2.5 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-[#414548] [&::-webkit-progress-value]:bg-[#0ed958]" max={view.settings.monthlyRequests} value={view.requests} />{percent}%</div>
              </div>
            </div>
          </section>
          <section className={card}>
            <Heading icon={ChatDotsIcon} title="Test Your AI">Try a question using your saved AI settings.</Heading>
            <form className="mt-3" onSubmit={(event) => { event.preventDefault(); void run(true); }}>
              <div className="flex items-center gap-3 rounded-xl border border-white/20 bg-white/[.04] p-2">
                <SparkleIcon size={23} className="ml-2 shrink-0" />
                <input aria-label="Test your AI" className="min-w-0 flex-1 bg-transparent text-sm outline-none" maxLength={2000} placeholder="Ask anything about your business..." value={prompt} onChange={(event) => setPrompt(event.target.value)} />
                <button className={primary + " size-10 !p-0"} aria-label="Send test question" disabled={!view.settings.enabled || !consent || !prompt.trim()}><PaperPlaneTiltIcon size={21} /></button>
              </div>
              <label className="mt-2 flex items-center gap-2 text-xs text-white/70"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />Allow Gemini to process this test and authorized workspace data.</label>
              {answer && <p className="mt-3 whitespace-pre-wrap break-words text-sm">{answer}</p>}
            </form>
          </section>
        </div>
      </fieldset>
      <section className={card}>
        <Heading icon={UsersIcon} title="Token Usage by Member">{number(view.tokens)} recorded tokens this month · UTC</Heading>
        <div className="mt-3 overflow-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="text-white/70"><th className="py-2">Member</th><th>Role at time of use</th><th className="text-right">Tokens</th></tr></thead>
            <tbody>{view.members.map((row, index) => <tr key={index} className="border-t border-white/10">
              <td className="flex items-center gap-3 py-2"><Avatar src={row.avatar} size={36} className="bg-emerald-950 text-emerald-100">{row.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</Avatar>{row.name}</td>
              <td>{row.role}</td><td className="text-right tabular-nums">{number(row.tokens)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {!view.members.length && <p className="py-2 text-sm text-white/60">No member usage recorded this month.</p>}
        {unassigned > 0 && <p className="mt-2 text-xs text-white/65">{number(unassigned)} earlier tokens have no member attribution.</p>}
      </section>
    </>}
  </section>;
}
