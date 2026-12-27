"use client";

import { calendarDate } from "@/lib/reporting-dates";
import { cashPeriodBounds, cashSeries, useWorkspaceFinance } from "@/lib/workspace-finance";

import { useState } from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";

function Sparkline({
  color,
  fill,
  path,
}: {
  color: string;
  fill: string;
  path: string;
}) {
  return (
    <svg
      viewBox="0 0 110 44"
      preserveAspectRatio="none"
      className="h-[36px] w-[92px] shrink-0 self-end"
    >
      <defs>
        <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".38" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        className="dashboard-chart-area"
        d={`${path} L110 44 L0 44Z`}
        fill={`url(#${fill})`}
      />
      <path
        className="dashboard-chart-line"
        pathLength={1}
        d={path}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Metric({
  title,
  value,
  delta,
  deltaClass,
  note,
  color,
  fill,
  path,
}: {
  title: string;
  value: string;
  delta: string;
  deltaClass: string;
  note: string;
  color: string;
  fill: string;
  path?: string;
}) {
  return (
    <article className="flex min-h-[90px] flex-col justify-between gap-1 rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1d1e1e,#171818)] px-[10px] py-[8px] shadow-[0_5px_18px_rgba(0,0,0,0.16)]">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-[12px] font-medium text-white/90">
          {title}
        </h2>
        <span
          className={`shrink-0 rounded-full px-[7px] py-[3px] text-[10px] font-semibold ${deltaClass}`}
        >
          {delta}
        </span>
      </div>
      <div className="flex min-w-0 items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="whitespace-nowrap text-[21px] font-bold leading-6 tracking-[-0.035em]">
            {value}
          </p>
          <p className="mt-[2px] text-[11px] text-white/75">
            {note}
          </p>
        </div>
        {path && <Sparkline color={color} fill={fill} path={path} />}
      </div>
    </article>
  );
}

type FinancialPeriod = "1M" | "3M" | "6M" | "1Y";

const financialPeriods = { "1M": { label: "Last 30 Days", days: 30, months: 1 }, "3M": { label: "Last 3 Months", days: 90, months: 3 }, "6M": { label: "Last 6 Months", days: 180, months: 6 }, "1Y": { label: "Last 12 Months", days: 365, months: 12 } };

const noTransactions = "No completed transactions for this period.";
const noRevenue = "No revenue recorded for this period.";
const noExpenses = "No completed expenses for this period.";

function financialPeriod({ transactions, cash }: ReturnType<typeof useWorkspaceFinance>, period: FinancialPeriod, now = new Date()) {
  const config = financialPeriods[period];
  const chart = cashSeries(transactions, config.days, 6, now);
  const balance = cash.accounts.reduce((total, account) => account.status === "Locked" ? total : total + Math.round(account.balance * 100), 0) / 100;
  const pnlRows = cashSeries(transactions, config.days, config.months, now).map((row) => {
    const netBurn = (Math.round(row.expenses * 100) - Math.round(row.income * 100)) / 100;
    return {
      month: row.label,
      revenue: row.income,
      expenses: row.expenses,
      netBurn,
      hasTransactions: row.transactionCount > 0,
      runway: netBurn > 0 && cash.accounts.length ? Math.max(0, balance) / netBurn : null,
    };
  });
  const expenseTotals = new Map<string, number>();
  const { start, end } = cashPeriodBounds(config.days, now);
  for (const row of transactions) {
    if (row.kind !== "Expense" || row.status !== "Completed") continue;
    const date = Date.parse(calendarDate(row.date) ?? "");
    if (!(date >= start && date < end)) continue;
    expenseTotals.set(row.category, (expenseTotals.get(row.category) ?? 0) + Math.abs(row.amount));
  }
  return { ...config, pnlRows, chart, expenseTotals };
}

const expenseCategories = [
  { color: "#46d183", name: "Cloud & Software" },
  { color: "#9570f4", name: "Payroll" },
  { color: "#c16ee2", name: "Contractors" },
  { color: "#479ce1", name: "Marketing & Growth" },
  { color: "#f4b431", name: "Operations & Office" },
];

type ExpenseRow = {
  color: string;
  name: string;
  value: string;
  percent: number;
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
  signDisplay: "negative",
});
const compactINR = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
  signDisplay: "negative",
});

function sparklinePath(values: number[]) {
  const points = values.length === 1 ? [values[0], values[0]] : values;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  return points
    .map((value, index) => {
      const x = 2 + (index * 106) / (points.length - 1);
      const y = 40 - ((value - min) / range) * 34;
      return `${index === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join(" ");
}

function CashFlowChart({ label, chart }: Pick<ReturnType<typeof financialPeriod>, "label" | "chart">) {
  const cashFlow = chart.map((row) => row.income);
  const burnRate = chart.map((row) => row.expenses - row.income);
  const min = Math.min(0, ...burnRate);
  const max = Math.max(1, ...cashFlow, ...burnRate);
  const getPoints = (values: number[]) =>
    values.map((value, index) => ({
      x: 60 + (index * 660) / Math.max(values.length - 1, 1),
      y: 205 - ((value - min) / (max - min)) * 185,
    }));
  const cashPoints = getPoints(cashFlow);
  const burnPoints = getPoints(burnRate);
  const linePath = (points: { x: number; y: number }[]) =>
    points
      .map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`)
      .join(" ");
  const areaPath = (points: { x: number; y: number }[]) =>
    `${linePath(points)} L720 205 L60 205 Z`;

  return (
    <svg
      viewBox="0 0 730 238"
      preserveAspectRatio="none"
      className="h-full w-full"
      role="img"
      aria-label={`Cash flow and burn rate chart for ${label}`}
    >
      <defs>
        <linearGradient id="green-area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#41cc8c" stopOpacity=".55" />
          <stop offset="1" stopColor="#41cc8c" stopOpacity=".03" />
        </linearGradient>
        <linearGradient id="purple-area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#9872e9" stopOpacity=".53" />
          <stop offset="1" stopColor="#9872e9" stopOpacity=".04" />
        </linearGradient>
      </defs>
      {Array.from({ length: 6 }, (_, index) => {
        const y = 20 + index * 37;
        const value = max - (max - min) * index / 5;
        return <g key={y}>
          <line
              x1="60"
            x2="720"
            y1={y}
            y2={y}
            stroke="rgba(255,255,255,.12)"
            strokeWidth="1"
          />
          <text x="4" y={y + 4} fill="rgba(255,255,255,.62)" fontSize="11">
            {compactINR.format(value)}
          </text>
        </g>;
      })}
      <path
        className="dashboard-chart-area"
        d={areaPath(cashPoints)}
        fill="url(#green-area)"
        opacity=".8"
      />
      <path
        className="dashboard-chart-line"
        pathLength={1}
        d={linePath(cashPoints)}
        fill="none"
        stroke="#55d69a"
        strokeWidth="2"
      />
      <path
        className="dashboard-chart-area dashboard-chart-delay-1"
        d={areaPath(burnPoints)}
        fill="url(#purple-area)"
        opacity=".7"
      />
      <path
        className="dashboard-chart-line dashboard-chart-delay-1"
        pathLength={1}
        d={linePath(burnPoints)}
        fill="none"
        stroke="#a17eea"
        strokeWidth="2"
      />
      {cashPoints.map((point, index) => chart[index].transactionCount > 0 && (
        <circle
          className="dashboard-chart-point"
          key={`cash-${chart[index].label}`}
          cx={point.x}
          cy={point.y}
          r="4"
          fill="#55d69a"
          stroke="#171818"
          strokeWidth="2"
          tabIndex={0}
          aria-label={`${chart[index].label} cash flow: ${inr.format(cashFlow[index])}`}
        >
          <title>{`${chart[index].label} · Cash flow ${inr.format(cashFlow[index])}`}</title>
        </circle>
      ))}
      {burnPoints.map((point, index) => chart[index].transactionCount > 0 && (
        <circle
          className="dashboard-chart-point dashboard-chart-delay-1"
          key={`burn-${chart[index].label}`}
          cx={point.x}
          cy={point.y}
          r="4"
          fill="#a17eea"
          stroke="#171818"
          strokeWidth="2"
          tabIndex={0}
          aria-label={`${chart[index].label} net burn: ${inr.format(burnRate[index])}`}
        >
          <title>{`${chart[index].label} · Net burn ${inr.format(burnRate[index])}`}</title>
        </circle>
      ))}
    </svg>
  );
}

function ExpenseDonut({ rows }: { rows: ExpenseRow[] }) {
  const center = 105;
  const outerRadius = 93;
  const innerRadius = 52;
  const gap = 4;
  const availableAngle = 360 - rows.length * gap;
  const totalPercent = rows.reduce(
    (total, row) => total + row.percent,
    0,
  );

  return (
    <svg
      viewBox="0 0 210 210"
      className="h-[205px] w-[205px] max-w-full"
      role="img"
      aria-label="Expense breakdown chart"
    >
      {rows.map((row, index) => {
        const percent = Math.round(row.percent);
        const previousPercent = rows
          .slice(0, index)
          .reduce((total, previousRow) => total + previousRow.percent, 0);
        const startAngle =
          -90 + (previousPercent / totalPercent) * availableAngle + index * gap;
        const endAngle =
          startAngle + (row.percent / totalPercent) * availableAngle;

        const getPoint = (angle: number, radius: number) => {
          const radians = (angle * Math.PI) / 180;
          return {
            x: center + Math.cos(radians) * radius,
            y: center + Math.sin(radians) * radius,
          };
        };
        const outerStart = getPoint(startAngle, outerRadius);
        const outerEnd = getPoint(endAngle, outerRadius);
        const innerEnd = getPoint(endAngle, innerRadius);
        const innerStart = getPoint(startAngle, innerRadius);
        const largeArc = endAngle - startAngle > 180 ? 1 : 0;

        return (
          <path
            className="dashboard-chart-segment"
            key={row.name}
            d={`M ${outerStart.x} ${outerStart.y} A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y} L ${innerEnd.x} ${innerEnd.y} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y} Z`}
            fill={row.color}
            stroke="#191a1a"
            strokeWidth="3"
            strokeLinejoin="round"
            tabIndex={0}
            aria-label={`${row.name}: ${row.value}, ${percent}% of expenses`}
          >
            <title>{`${row.name}: ${row.value} (${percent}%)`}</title>
          </path>
        );
      })}
    </svg>
  );
}

export default function OwnerFinancialOverviewPage() {
  const [period, setPeriod] = useState<FinancialPeriod>("1M");
  const [search, setSearch] = useState("");
  const currentPeriod = financialPeriod(useWorkspaceFinance(), period);
  const { chart, pnlRows, expenseTotals } = currentPeriod;
  const hasTransactions = pnlRows.some((row) => row.hasTransactions);
  const searchTerm = search.trim().toLowerCase();
  const totalRevenue = pnlRows.reduce(
    (total, row) => total + row.revenue,
    0,
  );
  const totalExpenses = pnlRows.reduce(
    (total, row) => total + row.expenses,
    0,
  );
  const averageMonthlyBurn =
    (totalExpenses - totalRevenue) / pnlRows.length;
  const profitMargin = totalRevenue ? ((totalRevenue - totalExpenses) / totalRevenue) * 100 : null;
  const expenseRows: ExpenseRow[] = [...expenseTotals.entries()].map(([name, value], index) => ({
    name, value: inr.format(value), percent: totalExpenses ? value / totalExpenses * 100 : 0, color: expenseCategories[index % expenseCategories.length].color,
  }));
  const visibleExpenseRows = expenseRows.filter((row) =>
    `${row.name} ${row.value} ${row.percent}`.toLowerCase().includes(searchTerm),
  );
  const visiblePnlRows = pnlRows.filter((row) => {
    const values = row.hasTransactions ? [row.revenue, row.expenses, row.netBurn].map((value) => inr.format(value)) : [];
    return [row.month, ...values].join(" ").toLowerCase().includes(searchTerm);
  });
  const recordStatus = hasTransactions ? "Recorded" : "No data";
  const metrics = [
    {
      title: "Gross Revenue",
      value: hasTransactions ? inr.format(totalRevenue) : "—",
      delta: recordStatus,
      deltaClass: "bg-[#173e2a] text-[#64ce8a]",
      note: hasTransactions ? currentPeriod.label : noTransactions,
      color: "#56d293",
      fill: "spark-revenue",
      path: hasTransactions ? sparklinePath(chart.map((row) => row.income)) : undefined,
    },
    {
      title: "Operating Expenses",
      value: hasTransactions ? inr.format(totalExpenses) : "—",
      delta: recordStatus,
      deltaClass: "bg-[#48294b] text-[#d58ae3]",
      note: hasTransactions ? currentPeriod.label : noTransactions,
      color: "#a87de3",
      fill: "spark-expenses",
      path: hasTransactions ? sparklinePath(chart.map((row) => row.expenses)) : undefined,
    },
    {
      title: "Net Cash Burn",
      value: hasTransactions ? `${inr.format(averageMonthlyBurn)}/mo` : "—",
      delta: recordStatus,
      deltaClass: "bg-[#4b3021] text-[#e89862]",
      note: hasTransactions ? "Expenses less revenue per month" : noTransactions,
      color: "#edaa59",
      fill: "spark-burn",
      path: hasTransactions ? sparklinePath(chart.map((row) => row.expenses - row.income)) : undefined,
    },
    {
      title: "Profit Margin",
      value: profitMargin === null ? "—" : `${profitMargin.toFixed(1)}%`,
      delta: profitMargin === null ? "No data" : "Recorded",
      deltaClass: "bg-[#244060] text-[#7db4f1]",
      note: profitMargin === null ? (hasTransactions ? noRevenue : noTransactions) : "Net margin for period",
      color: "#579be0",
      fill: "spark-margin",
      path: profitMargin === null ? undefined : sparklinePath(
        pnlRows.map(
          (row) => row.revenue ? ((row.revenue - row.expenses) / row.revenue) * 100 : 0,
        ),
      ),
    },
  ].filter((metric) =>
    `${metric.title} ${metric.value} ${metric.note}`
      .toLowerCase()
      .includes(searchTerm),
  );

  return (
    <OwnerWorkspacePage
      id="financial-overview"
      activePage="Financial Overview"
      title="Financial Overview"
      description={<>Cash flow, burn rate, and financial projections · {currentPeriod.label}.</>}
      searchValue={search}
      onSearchChange={setSearch}
      actions={
        <div className="relative shrink-0">
          <select
            aria-label="Financial overview time range"
            value={period}
            onChange={(event) =>
              setPeriod(event.currentTarget.value as FinancialPeriod)
            }
            className="appearance-none rounded-[7px] border border-white/[0.12] bg-[#191a1a] py-[6px] pl-[10px] pr-[34px] text-[12px] text-white outline-none transition focus:border-[#22c58b] focus:ring-2 focus:ring-[#20b987]/20"
          >
            {(Object.keys(financialPeriods) as FinancialPeriod[]).map(
              (range) => (
                <option key={range} value={range}>
                  {financialPeriods[range].label}
                </option>
              ),
            )}
          </select>
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="pointer-events-none absolute right-[10px] top-1/2 h-4 w-4 -translate-y-1/2 text-white/75"
            fill="none"
          >
            <path
              d="m4 6 4 4 4-4"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.6"
            />
          </svg>
        </div>
      }
    >
      <div className="grid gap-[10px] sm:grid-cols-2 2xl:grid-cols-4">
          {metrics.map((metric) => (
            <Metric key={`${period}-${metric.title}`} {...metric} />
          ))}
          {metrics.length === 0 && (
            <p className="col-span-full rounded-lg border border-white/10 p-4 text-xs text-white/60">
              No financial metrics match “{search}”.
            </p>
          )}
        </div>

        <div className="mt-[10px] grid gap-[10px] xl:grid-cols-[minmax(0,1.85fr)_minmax(310px,0.82fr)]">
          <div className="space-y-[10px]">
            <article
              id="cash-flow"
              className="rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1c1d1d,#171818)] p-[12px] shadow-[0_5px_18px_rgba(0,0,0,0.14)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[15px] font-semibold">
                  Cash Flow &amp; Burn Rate Analysis
                </h2>
                <div className="flex overflow-hidden rounded-[8px] border border-white/[0.12] text-[12px]">
                  {(Object.keys(financialPeriods) as FinancialPeriod[]).map(
                    (item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={period === item}
                      onClick={() => setPeriod(item)}
                      className={`px-[10px] py-[5px] ${period === item ? "bg-white/[0.08] font-semibold text-white underline underline-offset-[7px]" : "text-white/65 hover:bg-white/[0.05]"}`}
                    >
                      {item}
                    </button>
                    ),
                  )}
                </div>
              </div>
              {hasTransactions ? (
                <>
                  <div className="mt-[12px] h-[226px] sm:h-[255px]">
                    <CashFlowChart key={period} label={currentPeriod.label} chart={chart} />
                  </div>
                  <div className="ml-[6%] flex justify-between text-[11px] text-white/60">
                    {chart.map(({ label }) => <span key={label}>{label}</span>)}
                  </div>
                  <div className="mt-2 flex gap-4 text-[10px] text-white/65">
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#55d69a]" />
                      Cash flow
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#a17eea]" />
                      Net burn
                    </span>
                  </div>
                </>
              ) : (
                <p className="grid min-h-[226px] place-items-center text-sm text-white/60">{noTransactions}</p>
              )}
            </article>
            <article
              id="monthly-pl"
              className="rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1c1d1d,#171818)] p-[12px]"
            >
              <h2 className="mb-[9px] text-[15px] font-semibold">
                Monthly P&amp;L Summary
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="bg-white/[0.07] text-white/65">
                      <th className="rounded-l-[5px] px-[9px] py-[8px] font-medium">
                        Month
                      </th>
                      <th className="px-[9px] py-[8px] font-medium">Revenue</th>
                      <th className="px-[9px] py-[8px] font-medium">
                        Expenses
                      </th>
                      <th className="px-[9px] py-[8px] font-medium">
                        Net Burn
                      </th>
                      <th className="rounded-r-[5px] px-[9px] py-[8px] font-medium">
                        Runway
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {hasTransactions && visiblePnlRows.map((row) => (
                      <tr
                        key={row.month}
                        className="border-b border-white/[0.1] last:border-b-0"
                      >
                        <td className="px-[9px] py-[10px] font-medium">
                          {row.month}
                        </td>
                        {row.hasTransactions ? (
                          <>
                            <td className="px-[9px] py-[10px]">{inr.format(row.revenue)}</td>
                            <td className="px-[9px] py-[10px]">{inr.format(row.expenses)}</td>
                            <td className="px-[9px] py-[10px]">{inr.format(row.netBurn)}</td>
                            <td className="px-[9px] py-[10px]">
                              {row.runway === null
                                ? (row.netBurn <= 0 ? "No cash burn" : "No cash balance recorded")
                                : `${row.runway.toFixed(1)} mo`}
                            </td>
                          </>
                        ) : (
                          <td colSpan={4} className="px-[9px] py-[10px] text-white/55">No completed transactions for this interval.</td>
                        )}
                      </tr>
                    ))}
                    {(!hasTransactions || visiblePnlRows.length === 0) && (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-[9px] py-5 text-center text-white/55"
                        >
                          {hasTransactions
                            ? <>No months match “{search}”.</>
                            : `${noTransactions} Net burn is calculated from completed income and expenses.`}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>
          </div>
          <article
            id="expense-breakdown"
            className="rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1c1d1d,#171818)] p-[12px] shadow-[0_5px_18px_rgba(0,0,0,0.14)]"
          >
            <h2 className="text-[15px] font-semibold">Expense Breakdown</h2>
            {totalExpenses > 0 && (
              <div className="flex justify-center py-[12px]">
                <ExpenseDonut key={period} rows={expenseRows.filter((row) => row.percent > 0)} />
              </div>
            )}
            <ul>
              {visibleExpenseRows.map((row) => (
                <li
                  key={row.name}
                  className="flex items-center gap-[9px] border-b border-white/[0.1] py-[11px] last:border-b-0"
                >
                  <span
                    className="h-[19px] w-[19px] shrink-0 rounded-full"
                    style={{ backgroundColor: row.color }}
                  />
                  <span className="min-w-0 flex-1 truncate text-[12px]">
                    {row.name}
                  </span>
                  <span className="whitespace-nowrap text-[12px]">
                    {row.value}
                  </span>
                  <span className="w-[40px] text-right text-[11px] text-white/55">
                    ({Math.round(row.percent)}%)
                  </span>
                </li>
              ))}
              {visibleExpenseRows.length === 0 && (
                <li className="py-4 text-center text-xs text-white/55">
                  {expenseRows.length ? <>No expenses match “{search}”.</> : noExpenses}
                </li>
              )}
            </ul>
          </article>
        </div>
    </OwnerWorkspacePage>
  );
}
