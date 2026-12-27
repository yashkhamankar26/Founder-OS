"use client";

import {
  ArrowRightIcon, BellIcon, CalendarDotsIcon, CaretDownIcon, ChartLineUpIcon, ClipboardTextIcon,
  DatabaseIcon, FileTextIcon, LightningIcon, StackIcon, WalletIcon, type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { WorkspaceRoleBadge } from "@/components/layouts/workspace-role-badge";
import { useOwnerInbox } from "@/components/notifications/owner-inbox";
import { ForecastDays } from "@/components/workflows/cash-planning-page";
import { rupees, total, useWorkflows } from "@/components/workflows/workflow-client";
import { getWeeklyBriefing, subscribe } from "@/lib/workspace-state";
import styles from "./dashboard.module.css";

type Tone = "green" | "blue" | "purple" | "gold";

const art = {
  setup: "setup-wave",
  cash: "recorded-cash",
  inbox: "inbox",
  collections: "collections",
  collectionsWave: "collections-wave",
  forecast: "forecast-wave",
  recent: "recent",
} as const;

function comparison(current: number, before: number) {
  if (!before) return "No prior-period baseline";
  const change = (current - before) / before;
  return new Intl.NumberFormat("en-IN", {
    style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero",
  }).format(change) + " vs prior period";
}

function Decoration({ name }: { name: keyof typeof art }) {
  return (
    <span
      className={styles.art}
      data-art={name}
      aria-hidden="true"
      style={{ backgroundImage: `url("/owner-dashboard/${art[name]}.webp")` }}
    />
  );
}

function CardIcon({ icon: Icon }: { icon: Icon }) {
  const filled = Icon === StackIcon || Icon === WalletIcon || Icon === BellIcon || Icon === LightningIcon;
  return <span className={styles.icon}><Icon weight={filled ? "fill" : "bold"} aria-hidden="true" /></span>;
}

function DashboardLink({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={`inline-flex shrink-0 items-center gap-2 font-semibold hover:underline ${className}`}>
      {children} <ArrowRightIcon size={17} weight="bold" aria-hidden="true" />
    </Link>
  );
}

function DashboardCard({ tone, icon, title, action, decoration, children }: {
  tone: Tone;
  icon: Icon;
  title: string;
  action?: { href: string; label: string };
  decoration?: "inbox" | "collections" | "forecast" | "recent";
  children: ReactNode;
}) {
  return (
    <section className={`${styles.card} ${styles[tone]} ${styles.detail}`} data-detail={decoration}>
      {decoration === "collections" && <Decoration name="collectionsWave" />}
      {decoration && <Decoration name={decoration} />}
      <CardIcon icon={icon} />
      <div className="relative min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <h2 className={styles.cardTitle}>{title}</h2>
          {action && <DashboardLink href={action.href} className="leading-6">{action.label}</DashboardLink>}
        </div>
        <div className="mt-1.5 space-y-2">{children}</div>
      </div>
    </section>
  );
}

export default function Dashboard() {
  const [days, setDays] = useState(30);
  const { data, error, workspace, setError } = useWorkflows("", days);
  const inbox = useOwnerInbox();
  const briefing = useSyncExternalStore(subscribe, getWeeklyBriefing, () => undefined);
  const root = workspace + "/owner";
  const plan = data?.plan;
  const outstanding = data?.invoices.filter((row) => row.outstanding > 0) ?? [];
  const overdue = outstanding.filter((row) => row.daysOverdue > 0);
  const actions = inbox.items.filter((item) => item.actionNeeded).slice(0, 6);
  const needsSetup = data?.setup && Object.values(data.setup.confirmations).filter(Boolean).length < 5;
  const metrics = [
    { title: "Available cash", value: plan?.available, path: "cash-planning", detail: plan?.available == null ? "Confirm dated account balances" : "Current unlocked account balances", icon: WalletIcon, tone: "green" },
    { title: "Outstanding invoices", value: data ? total(outstanding.map((row) => row.outstanding)) : undefined, path: "collections", detail: data ? `${outstanding.length} open invoices` : "", icon: FileTextIcon, tone: "blue" },
    { title: "Upcoming payments", value: plan?.upcoming, path: "cash-planning#scheduled", detail: plan ? `${plan.from} to ${plan.to}` : "", icon: CalendarDotsIcon, tone: "purple" },
    { title: "Forecast closing cash", value: plan?.closing, path: "cash-planning", detail: plan ? `As of ${plan.to}` : "", icon: ChartLineUpIcon, tone: "gold" },
  ] satisfies { title: string; value?: number | null; path: string; detail: string; icon: Icon; tone: Tone }[];

  return (
    <OwnerWorkspacePage activePage="Dashboard" title={<span className="flex flex-wrap items-center gap-2.5">Dashboard <WorkspaceRoleBadge /></span>}>
      <div className={styles.grid}>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        {!data && !error && <p role="status" className="sr-only">Loading dashboard…</p>}
        {needsSetup && (
          <section className={`${styles.card} ${styles.green} ${styles.setup}`}>
            <Decoration name="setup" />
            <CardIcon icon={StackIcon} />
            <div className="relative min-w-0 flex-1">
              <h2 className={styles.setupTitle}>Workspace setup</h2>
              <p className="mt-1">Review preferences, starting cash, customers, invoices and recurring payments.</p>
            </div>
            <DashboardLink href={root + "/setup"} className={styles.setupButton}>Continue setup</DashboardLink>
          </section>
        )}

        <section className={styles.metrics} aria-label="Financial summary">
          {metrics.map(({ title, value, path, detail, tone, icon }) => (
            <Link key={title} href={root + "/" + path} className={`${styles.card} ${styles[tone]} ${styles.metric}`}>
              <CardIcon icon={icon} />
              <div className="min-w-0">
                <h2>{title}</h2>
                <p className={styles.metricValue}>{!data && !error ? "—" : rupees(value)}</p>
                {detail && <p>{detail}</p>}
              </div>
            </Link>
          ))}
        </section>

        <section className={`${styles.card} ${styles.green} ${styles.cash}`}>
          {data && !data.cash?.count && <Decoration name="cash" />}
          <CardIcon icon={ClipboardTextIcon} />
          <div className={styles.cashContent}>
            <div className="min-w-0">
              <h2 className={styles.cardTitle}>Recorded cash activity</h2>
              <p className="mt-1.5">{data ? `${data.from} to ${data.today}` : "Select a historical period"}</p>
            </div>
            <label className={styles.period}>
              Period
              <span className={styles.periodField}>
                <select
                  value={days}
                  onChange={(event) => {
                    setError("");
                    setDays(Number(event.currentTarget.value));
                  }}
                >
                  <option value={30}>Last 30 days</option>
                  <option value={90}>Last 90 days</option>
                  <option value={180}>Last 180 days</option>
                  <option value={365}>Last 365 days</option>
                </select>
                <CaretDownIcon size={16} weight="bold" aria-hidden="true" />
              </span>
            </label>
            <div className={`${styles.cashDetails} ${data?.cash?.count ? "" : styles.cashEmpty}`}>
              {data?.cash?.count ? (
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {([
                    ["Cash in", data.cash.inflow, data.previous?.inflow],
                    ["Cash out", data.cash.outflow, data.previous?.outflow],
                    ["Net cash flow", data.cash.net, undefined],
                  ] as const).map(([title, value, prior]) => (
                    <Link key={title} href={root + "/transactions"} className="rounded-[11px] border border-white/10 p-3 hover:border-white/20">
                      <p>{title}</p>
                      <p className="text-lg font-semibold">{rupees(value)}</p>
                      {prior !== undefined && <p className="text-xs text-white/75">{comparison(value, prior)}</p>}
                    </Link>
                  ))}
                </div>
              ) : data && (
                <p>No completed cash transactions in this period. <Link className="font-semibold hover:underline" href={root + "/transactions/add"}>Add transaction</Link></p>
              )}
              {briefing && (
                <p className={styles.briefing}>
                  <strong>Weekly Briefing</strong> · {briefing.from} to {briefing.to} · Revenue {rupees(briefing.revenue)} · Expenses {rupees(briefing.expenses)}
                  {briefing.recommendation ? " · " + briefing.recommendation : ""}
                </p>
              )}
            </div>
          </div>
        </section>

        <div className={styles.detailsGrid}>
          <DashboardCard tone="purple" icon={BellIcon} title="Action inbox"
            action={{ href: root + "/notifications", label: "All notifications" }}
            decoration={!actions.length && !inbox.error && !inbox.loading ? "inbox" : undefined}>
            {inbox.error && <p className="text-sm text-rose-300">{inbox.error}</p>}
            {inbox.loading ? <p>Loading actions…</p> : actions.length ? (
              <ul className="divide-y divide-white/15">
                {actions.map((item) => (
                  <li key={item.id} className="py-2">
                    <Link className="font-semibold hover:underline" href={root + "/" + (item.link ?? "notifications")}>{item.title}</Link>
                    <p>{item.description}</p>
                  </li>
                ))}
              </ul>
            ) : <p>No items need attention.</p>}
          </DashboardCard>

          <DashboardCard tone="gold" icon={DatabaseIcon} title="Collections summary"
            action={{ href: root + "/collections", label: "Open Collections" }}
            decoration={data && !outstanding.length ? "collections" : undefined}>
            {data && <p>{overdue.length} overdue · {rupees(total(overdue.map((row) => row.outstanding)))} as of {data.today}</p>}
            {data && !outstanding.length && (
              <p>No outstanding invoices. <Link className="font-semibold hover:underline" href={root + "/invoices/create"}>Create an invoice</Link></p>
            )}
            {outstanding.length > 0 && (
              <ul className="divide-y divide-white/15">
                {[...outstanding].sort((a, b) => b.daysOverdue - a.daysOverdue).slice(0, 5).map((row) => (
                  <li className="flex flex-wrap justify-between gap-2 py-2" key={row.id}>
                    <Link title={row.id} className="font-semibold hover:underline" href={root + "/collections?invoice=" + encodeURIComponent(row.id)}>{row.shortId} · {row.client}</Link>
                    <span>{rupees(row.outstanding)}{row.daysOverdue > 0 ? ` · ${row.daysOverdue} days overdue` : ""}</span>
                  </li>
                ))}
              </ul>
            )}
          </DashboardCard>

          <DashboardCard tone="green" icon={ChartLineUpIcon} title="Cash forecast"
            action={{ href: root + "/cash-planning", label: "Open cash plan" }}
            decoration={data && plan?.available == null ? "forecast" : undefined}>
            {plan?.available != null ? (
              <>
                <p>{plan.from} to {plan.to} · Lowest daily balance {rupees(plan.lowest)}</p>
                <ForecastDays plan={plan} />
              </>
            ) : data && <p>Dated opening balances are required to calculate daily closing cash.</p>}
          </DashboardCard>

          <DashboardCard tone="purple" icon={LightningIcon} title="Recent activity" decoration="recent">
            {data?.activity.length ? (
              <ul className={styles.activity}>
                {data.activity.map((item) => {
                  const href = item.invoiceId ? "/collections?invoice=" + encodeURIComponent(item.invoiceId)
                    : item.expenseId ? "/expenses/" + encodeURIComponent(item.expenseId)
                    : item.transactionId ? "/transactions/" + encodeURIComponent(item.transactionId) : undefined;
                  return (
                    <li key={item.id}>
                      <p><time dateTime={item.at}>{item.at.slice(0, 10)}</time>{item.actor ? " · " + item.actor : ""}</p>
                      {href ? <Link className="font-semibold hover:underline" href={root + href}>{item.text}</Link> : <span className="font-semibold">{item.text}</span>}
                    </li>
                  );
                })}
              </ul>
            ) : data && <p>No activity has been recorded.</p>}
          </DashboardCard>
        </div>
      </div>
    </OwnerWorkspacePage>
  );
}
