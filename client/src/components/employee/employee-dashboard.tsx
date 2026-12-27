"use client";

import { ArrowClockwiseIcon, CalendarBlankIcon, CaretDownIcon, CheckCircleIcon, ClockIcon, FileTextIcon, PencilSimpleLineIcon, ReceiptIcon, UserIcon, WalletIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { readExpenses, subscribeToExpenses, type StoredExpense } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import { useReportingDate } from "@/hooks/use-reporting-date";
import { WorkspaceRoleBadge } from "@/components/layouts/workspace-role-badge";
import { employeeDate, employeeExpenseActivity, employeeExpenseMatches, employeeExpenseStatus, employeeMoney, expenseDateRange, expensesInRange, latestExpenseDecision, summarizeEmployeeExpenses, type ExpenseDateRange, type ExpensePeriod } from "./employee-dashboard-metrics";
import { refreshWorkspace } from "@/lib/workspace-state";
import { ActivityList, ExpenseTable } from "./employee-expense-views";
import { useEmployeeWorkspace } from "./employee-workspace-shell";
import { employeeChevronClass, employeeLinkClass, employeeSelectClass, employeeTone, toneIconClass } from "./employee-styles";

const panelClass = "flex min-w-0 flex-col rounded-[9px] border border-[#363d40] bg-[#171b1c] px-[11px] pt-[9px] pb-2 [&_h2]:text-[19px] [&_h2]:leading-tight [&_h2]:font-[590] [&_h2]:tracking-[-0.022em]";
const panelFooterClass = `mt-auto block w-full border-t border-[#343c3e] pt-[5px] pb-px text-center ${employeeLinkClass}`;
const legendClass = "flex min-h-[17px] flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]";
const legendItemClass = "inline-flex items-center gap-[5px] [&_i]:size-[11px] [&_i]:shrink-0 [&_i]:rounded-[3px] [&_i]:bg-(--chart)";
const paymentSegmentClass = "grid min-w-0 shrink-0 place-items-center font-[750] text-white [background:color-mix(in_srgb,var(--chart)_60%,#101212)] not-first:shadow-[inset_1px_0_#141b17]";
const quickActionClass = "flex min-h-[66px] flex-col items-center justify-center gap-[5px] rounded-[7px] border p-1 text-center";
const secondaryActionClass = `${quickActionClass} border-[#3c4345]`;

const emptyExpenses: StoredExpense[] = [];
const noExpenses = () => emptyExpenses;
const periods = [
  "This Week",
  "This Month",
  "Last 30 Days",
  "Custom Range",
] as const;
const series = [
  { key: "submitted", label: "Submitted", tone: "blue" },
  { key: "approved", label: "Approved", tone: "purple" },
  { key: "pending", label: "Pending", tone: "amber" },
  { key: "rejected", label: "Rejected", tone: "red" },
  { key: "reimbursed", label: "Reimbursed", tone: "mint" },
] as const;

type SeriesKey = (typeof series)[number]["key"];
type ExpenseTotals = ReturnType<typeof summarizeEmployeeExpenses>;
function ExpenseChart({
  totals,
  period,
  onPeriod,
  custom,
  setCustom,
  maxDate,
  filter,
  setFilter,
}: {
  totals: ExpenseTotals;
  period: ExpensePeriod;
  onPeriod: (period: ExpensePeriod) => void;
  custom: ExpenseDateRange;
  setCustom: (range: ExpenseDateRange) => void;
  maxDate: string;
  filter: SeriesKey | null;
  setFilter: (key: SeriesKey) => void;
}) {
  const maximum = Math.max(...series.map(({ key }) => totals[key]), 1);
  const scale = 10 ** Math.floor(Math.log10(maximum / 4));
  const step = Math.ceil(maximum / (4 * scale)) * scale;
  return (
    <section
      className={panelClass}
      aria-labelledby="employee-expense-overview"
    >
      <div className="flex items-start justify-between gap-[7px] max-[1201px]:flex-wrap">
        <div>
          <h2 id="employee-expense-overview">My Expense Overview</h2>
          <p className="mt-0.5 text-[12px] text-[#c5caca]">Track your submitted expenses over time.</p>
        </div>
        <div
          className="mt-[3px] flex max-w-full shrink-0 overflow-x-auto rounded-[5px] border border-[#383e41] bg-[#1b1f21]"
          role="group"
          aria-label="Expense chart period"
        >
          {periods.map((item) => (
            <button
              type="button"
              key={item}
              className="px-[6px] py-[3px] text-[10px] whitespace-nowrap not-first:border-l not-first:border-[#2d3335] hover:bg-[#353a3d] aria-pressed:bg-[#353a3d]"
              aria-pressed={period === item}
              onClick={() => onPeriod(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      {period === "Custom Range" && (
        <div className="mt-1.5 flex flex-wrap gap-2 text-[#cbd4d4] [&_input]:rounded-sm [&_input]:border [&_input]:border-[#4a5456] [&_input]:px-[3px] [&_input]:py-0.5 [&_input]:scheme-dark">
          <label>
            From{" "}
            <input
              aria-label="Chart start date"
              type="date"
              required
              max={custom.to}
              value={custom.from}
              onChange={(event) =>
                event.target.value &&
                setCustom({ ...custom, from: event.target.value })
              }
            />
          </label>
          <label>
            To{" "}
            <input
              aria-label="Chart end date"
              type="date"
              required
              min={custom.from}
              max={maxDate}
              value={custom.to}
              onChange={(event) =>
                event.target.value &&
                setCustom({ ...custom, to: event.target.value })
              }
            />
          </label>
          {custom.from > custom.to && (
            <span role="status">
              Choose an end date on or after the start date.
            </span>
          )}
        </div>
      )}
      <div
        className="mt-[23px] mr-1 mb-[7px] grid h-[91px] grid-cols-[52px_minmax(0,1fr)]"
        aria-label={series
          .map(({ key, label }) => label + " " + employeeMoney(totals[key]))
          .join(", ")}
      >
        <div className="flex flex-col items-end justify-between pr-[7px] text-[9px] leading-[0] text-[#b7c0c2]" aria-hidden="true">
          {[4, 3, 2, 1, 0].map((tick) => (
            <span key={tick}>{tick ? employeeMoney(tick * step) : "0"}</span>
          ))}
        </div>
        <div className="flex min-w-0 items-end justify-around gap-[5px] border-b border-[#333b3c] [background:repeating-linear-gradient(to_bottom,#31383a_0_1px,transparent_1px_25%)]">
          {series.map(({ key, label, tone }) => (
            <button
              type="button"
              key={key}
              aria-label={`${label}, ${employeeMoney(totals[key])}`}
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`relative min-h-0.5 w-[14%] min-w-4 max-w-[72px] rounded-t-[5px] bg-(--chart) shadow-[inset_0_1px_1px_#ffffff38] transition-[height] duration-[230ms] ease-[ease] hover:outline hover:outline-(--accent) hover:brightness-[1.16] aria-pressed:outline aria-pressed:outline-(--accent) aria-pressed:brightness-[1.16] motion-reduce:transition-none ${employeeTone[tone]}`}
              style={{ height: (totals[key] / (4 * step)) * 100 + "%" }}
            >
              <span className="absolute bottom-[calc(100%+1px)] left-1/2 -translate-x-1/2 text-[10px] whitespace-nowrap">{employeeMoney(totals[key])}</span>
            </button>
          ))}
        </div>
      </div>
      <div
        className={`justify-center ${legendClass}`}
        aria-label="Filter recent expenses by status"
      >
        {series.map(({ key, label, tone }) => (
          <button
            type="button"
            key={key}
            className={`${legendItemClass} ${employeeTone[tone]} aria-pressed:underline`}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
          >
            <i aria-hidden />
            {label}
            {key === "rejected" && totals.rejected > 0
              ? `: ${employeeMoney(totals.rejected)}`
              : ""}
          </button>
        ))}
      </div>
    </section>
  );
}

function ReimbursementChart({
  totals,
  onOpen,
}: {
  totals: ExpenseTotals;
  onOpen: () => void;
}) {
  const paidPercent =
    totals.approvedForPayment > 0
      ? (totals.reimbursed / totals.approvedForPayment) * 100
      : 0;
  return (
    <section
      className={panelClass}
      aria-labelledby="employee-reimbursement-status"
    >
      <h2 id="employee-reimbursement-status">My Reimbursement Status</h2>
      <dl className="mt-[11px] mb-3.5 flex flex-wrap justify-between gap-x-3 gap-y-2 [&_dd]:mt-0.5 [&_dd]:text-[clamp(19px,1.95vw,26px)] [&_dd]:leading-[1.1] [&_dd]:font-[750] [&_dt]:text-[13px]">
        <div>
          <dt>Total Approved</dt>
          <dd className="text-[#c4d0ef]">{employeeMoney(totals.approvedForPayment)}</dd>
        </div>
        <div>
          <dt>Total Reimbursed</dt>
          <dd className="text-[#78d3b1]">{employeeMoney(totals.reimbursed)}</dd>
        </div>
        <div>
          <dt>Remaining to Be Reimbursed</dt>
          <dd className="text-[#f1d7ad]">{employeeMoney(totals.remaining)}</dd>
        </div>
      </dl>
      <button
        type="button"
        className="flex min-h-9 w-full overflow-hidden rounded-lg border border-[#45504d] bg-[#232a2b]"
        onClick={onOpen}
        aria-label={`View reimbursements. ${employeeMoney(totals.reimbursed)} paid and ${employeeMoney(totals.remaining)} pending`}
      >
        {totals.approvedForPayment === 0 ? (
          <span className="grid w-full place-items-center text-[11px]">
            No approved reimbursements in this period
          </span>
        ) : (
          <>
            {paidPercent > 0 && (
              <span className={`${paymentSegmentClass} ${employeeTone.mint}`} style={{ flexBasis: paidPercent + "%" }}>
                {paidPercent >= 9 && Math.round(paidPercent) + "%"}
              </span>
            )}
            {paidPercent < 100 && (
              <span
                className={`${paymentSegmentClass} ${employeeTone.amber}`}
                style={{ flexBasis: 100 - paidPercent + "%" }}
              >
                {paidPercent <= 91 && 100 - Math.round(paidPercent) + "%"}
              </span>
            )}
          </>
        )}
      </button>
      <div className={`mt-2.5 justify-between ${legendClass}`}>
        <span className={`${legendItemClass} ${employeeTone.mint}`}>
          <i aria-hidden />
          {employeeMoney(totals.reimbursed)} — Paid
        </span>
        <span className={`${legendItemClass} ${employeeTone.amber}`}>
          <i aria-hidden />
          {employeeMoney(totals.remaining)} — Approved, payment pending
        </span>
      </div>
    </section>
  );
}

function Timeline({
  expense,
  name,
  expenses,
  onSelect,
}: {
  expense?: StoredExpense;
  name: string;
  expenses: StoredExpense[];
  onSelect: (id: string) => void;
}) {
  const reviewed = expense && expense.status !== "Pending";
  const decisionAt = expense?.reviewedAt ?? (expense && latestExpenseDecision(expense)?.at);
  const finalStep = expense?.reimbursement
    ? 4
    : reviewed
      ? 3
      : expense
        ? 1
        : -1;
  const steps = [
    { title: "Expense Created", detail: expense ? expense.submittedBy || name : "" },
    { title: "Submitted for Approval", detail: expense ? employeeDate(expense.submittedAt ?? expense.date) : "" },
    { title: "Reviewed by Finance / Owner", detail: reviewed && decisionAt ? employeeDate(decisionAt) : "Awaiting review" },
    {
      title: reviewed ? expense.status : "Approval Decision",
      detail: reviewed ? "" : "Pending",
    },
    {
      title: "Reimbursement",
      detail: expense?.reimbursement
        ? "Paid · " + employeeDate(expense.reimbursement.paidAt)
        : expense?.status === "Rejected" || expense?.reimbursable === false
          ? "Not applicable"
          : reviewed ? "Payment pending" : "Awaiting approval",
    },
  ];
  return (
    <section
      className={panelClass}
      aria-label={
        expense
          ? `Expense approval timeline for ${expense.description}`
          : "Expense approval timeline"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>Expense Approval Timeline</h2>
        {expense && (
          <select aria-label="Expense to track" value={String(expense.id)} className={employeeSelectClass} onChange={(event) => onSelect(event.target.value)}>
            {expenses.map((item) => <option key={item.id} value={String(item.id)}>{item.description}</option>)}
          </select>
        )}
      </div>
      {!expense ? <p className="py-4 text-white/65">Submitted expenses will appear here.</p> : (
      <ol className="mt-[11px] grid grid-cols-5 pt-2.5">
        {steps.map(({ title, detail }, index) => (
          <li
            key={title}
            className="relative flex min-h-[46px] flex-col items-center px-1 pt-[3px] text-center text-[11px] leading-[1.2] before:absolute before:-top-2.5 before:z-1 before:size-[11px] before:rounded-full before:border-2 before:border-[#7196ca] before:bg-[#171b1c] not-first:after:absolute not-first:after:-top-[5px] not-first:after:right-[calc(50%+7px)] not-first:after:h-px not-first:after:w-[calc(100%-14px)] not-first:after:bg-[#7196ca] data-[complete=true]:before:bg-[#7196ca] aria-[current=step]:before:outline aria-[current=step]:before:outline-offset-2 aria-[current=step]:before:outline-[#93b9f0]"
            data-complete={index <= finalStep}
            aria-current={index === finalStep ? "step" : undefined}
          >
            <small className="mb-0.5 text-[10px] text-[#c7d0d3]">Step {index + 1}.</small>
            <span>{title}</span>
            {detail && <span>{detail}</span>}
          </li>
        ))}
      </ol>
      )}
    </section>
  );
}

export default function EmployeeDashboard() {
  const { base, name, query, selectedExpense, openExpense, openPanel } = useEmployeeWorkspace();
  const expenses = useSyncExternalStore(
    subscribeToExpenses,
    readExpenses,
    noExpenses,
  );
  const today = useReportingDate();
  const [period, setPeriod] =
    useState<Exclude<ExpensePeriod, "Custom Range">>("Last 30 Days");
  const [chartPeriod, setChartPeriod] = useState<ExpensePeriod>("This Month");
  const [custom, setCustom] = useState<ExpenseDateRange>(() => ({
    from: today.slice(0, 7) + "-01",
    to: today,
  }));
  const [filter, setFilter] = useState<SeriesKey | null>(null);
  const [trackedExpenseId, setTrackedExpenseId] = useState("");
  useEffect(() => {
    void refreshWorkspace();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshWorkspace();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const timelineExpenses = [...expenses].sort(
    (a, b) => Date.parse(b.submittedAt ?? b.date) - Date.parse(a.submittedAt ?? a.date),
  );
  const rangeExpenses = useMemo(
    () => expensesInRange(expenses, expenseDateRange(period, today, custom)),
    [expenses, period, today, custom],
  );
  const chartExpenses = useMemo(
    () =>
      expensesInRange(expenses, expenseDateRange(chartPeriod, today, custom)),
    [expenses, chartPeriod, today, custom],
  );
  const totals = summarizeEmployeeExpenses(rangeExpenses);
  const chartTotals = summarizeEmployeeExpenses(chartExpenses);
  const recent = [...(filter ? chartExpenses : rangeExpenses)].sort(
    (a, b) =>
      Date.parse(b.submittedAt ?? b.date) - Date.parse(a.submittedAt ?? a.date),
  );
  const shown = recent.filter((expense) => {
    const matchesStatus =
      !filter ||
      filter === "submitted" ||
      (filter === "approved"
        ? expense.status === "Approved"
        : employeeExpenseStatus(expense).toLowerCase() === filter);
    return matchesStatus && employeeExpenseMatches(expense, query);
  });
  const activity = employeeExpenseActivity(expenses);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hourCycle: "h23",
    }).format(new Date()),
  );
  const greeting = hour < 12 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
  const dateScope =
    period === "This Month"
      ? "This month"
      : period === "This Week"
        ? "This week"
        : "Last 30 days";
  const cards = [
    {
      title: "Total Submitted",
      value: totals.submitted,
      note: dateScope,
      tone: "blue",
      Icon: ReceiptIcon,
    },
    {
      title: "Pending Approval",
      value: totals.pending,
      note: "Waiting for review",
      tone: "amber",
      Icon: ClockIcon,
    },
    {
      title: "Approved",
      value: totals.approved,
      note: "Approved expenses",
      tone: "purple",
      Icon: CheckCircleIcon,
    },
    {
      title: "Reimbursed",
      value: totals.reimbursed,
      note: "Payment completed",
      tone: "mint",
      Icon: WalletIcon,
    },
  ] as const;
  return (
    <>
      <header className="mt-1 mb-[11px] flex items-center justify-between gap-3 max-[641px]:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="m-0 text-[clamp(23px,2.25vw,30px)] leading-[1.18] font-[720] tracking-[-0.035em]">
              Good {greeting}, {name.split(/\s+/)[0]}!{" "}
              <span className="text-[0.85em]" aria-hidden="true">
                👋
              </span>
            </h1>
            <WorkspaceRoleBadge />
          </div>
          <p className="mt-0.5 text-sm leading-[1.3] text-[#c3c7c6] max-[641px]:text-xs">
            Track your expenses, manage submissions and stay updated on
            reimbursements.
          </p>
        </div>
        <div className="relative min-w-0 shrink-0">
          <CalendarBlankIcon aria-hidden className="pointer-events-none absolute top-1/2 left-2 size-[15px] -translate-y-1/2" />
          <select
            aria-label="Dashboard date range"
            className={`${employeeSelectClass} pl-[29px] text-[12px] max-[641px]:text-[10px]`}
            value={period}
            onChange={(event) => {
              const next = event.target.value as Exclude<
                ExpensePeriod,
                "Custom Range"
              >;
              setPeriod(next);
              setChartPeriod(next);
              setFilter(null);
            }}
          >
            {periods.slice(0, 3).map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <CaretDownIcon aria-hidden className={employeeChevronClass} />
        </div>
      </header>
      <div className="mb-[11px] grid grid-cols-4 gap-3 max-[991px]:grid-cols-2 max-[641px]:gap-[7px]">
        {cards.map(({ title, value, note, tone, Icon }) => (
          <article key={title} className={`flex min-h-[94px] min-w-0 items-center gap-[11px] rounded-[10px] border px-3 py-[11px] [background:linear-gradient(118deg,var(--tint),color-mix(in_srgb,var(--tint)_77%,#131716))] [border-color:color-mix(in_srgb,var(--accent)_17%,#2b3031)] max-[641px]:min-h-[78px] max-[641px]:gap-[7px] max-[641px]:p-2 ${employeeTone[tone]}`}>
            <span className={`mt-[5px] size-[46px] self-start rounded-[9px] max-[641px]:size-8 ${toneIconClass}`}>
              <Icon aria-hidden className="size-[27px] max-[641px]:size-[21px]" />
            </span>
            <div>
              <h2 className="text-[13px] font-medium">{title}</h2>
              <p className="mt-0.5 text-[clamp(19px,2vw,27px)] leading-[1.15] font-[750] tracking-[-0.025em] [color:color-mix(in_srgb,var(--accent)_55%,#fff)] [overflow-wrap:anywhere]">{employeeMoney(value)}</p>
              <small className="mt-0.5 block text-[12px] text-[#cbd0d0] max-[641px]:text-[10px]">{note}</small>
            </div>
          </article>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1.025fr)_minmax(0,1fr)] items-stretch gap-[11px] max-[991px]:grid-cols-1">
        <ExpenseChart
          totals={chartTotals}
          period={chartPeriod}
          onPeriod={setChartPeriod}
          custom={custom}
          setCustom={setCustom}
          maxDate={today}
          filter={filter}
          setFilter={(key) =>
            setFilter((previous) => (previous === key ? null : key))
          }
        />
        <ReimbursementChart
          totals={totals}
          onOpen={() => openPanel("reimbursements")}
        />
        <section className={panelClass}>
          <div className="flex items-center justify-between gap-[5px]">
            <h2>My Recent Expenses</h2>
            {filter && (
              <button
                className={employeeLinkClass}
                type="button"
                onClick={() => setFilter(null)}
              >
                Clear chart filter
              </button>
            )}
          </div>
          <ExpenseTable expenses={shown.slice(0, 4)} view={openExpense} />
          <Link data-workspace-button="plain" className={panelFooterClass} href={base + "/my-expenses"}>
            View All Expenses
          </Link>
        </section>
        <section className={panelClass}>
          <h2>Recent Notifications</h2>
          <ActivityList rows={activity.slice(0, 4)} onView={openExpense} />
          <button
            data-workspace-button="plain"
            className={panelFooterClass}
            type="button"
            onClick={() => openPanel("notifications")}
          >
            View All Notifications
          </button>
        </section>
        <section className={panelClass}>
          <h2>Quick Actions</h2>
          <div className="mt-1.5 grid grid-cols-4 gap-[9px] max-[641px]:grid-cols-2">
            <Link
              data-workspace-button="primary"
              className={`${quickActionClass} border-emerald-500`}
              href={base + "/raise-expense"}
            >
              <PencilSimpleLineIcon size={21} />
              Submit Expense
            </Link>
            <Link data-workspace-button="secondary" href={base + "/my-expenses"} className={secondaryActionClass}>
              <FileTextIcon size={21} />
              View My Expenses
            </Link>
            <button data-workspace-button="secondary" type="button" className={secondaryActionClass} onClick={() => openPanel("reimbursements")}>
              <ArrowClockwiseIcon size={21} />
              Track Reimbursements
            </button>
            <button data-workspace-button="secondary" type="button" className={secondaryActionClass} onClick={() => openPanel("profile")}>
              <UserIcon size={21} />
              Update Profile
            </button>
          </div>
        </section>
        <Timeline
          expense={timelineExpenses.find((item) => String(item.id) === trackedExpenseId) ?? selectedExpense ?? timelineExpenses[0]}
          expenses={timelineExpenses}
          name={name}
          onSelect={setTrackedExpenseId}
        />
      </div>
    </>
  );
}
