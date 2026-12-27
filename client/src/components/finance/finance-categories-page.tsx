"use client";

import { readWorkspaceStorage, removeWorkspaceStorage, saveWorkspaceStorage } from "@/lib/workspace-state";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type Category = {
  id: number;
  name: string;
  type: "Expense" | "Income" | "Tax";
  budget: number;
  spend: number;
  active: boolean;
  color: string;
  icon: string;
};
type Rule = {
  id: number;
  keyword: string;
  match: string;
  destination: string;
  active: boolean;
};
const panel =
  "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#191c1d,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.16)]";
const initialCategories: Category[] = [];
const initialRules: Rule[] = [];
const inr = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;
const categoryStorageKey = "founder-os-finance-category-state";

function MetricIcon({ name }: { name: "ledger" | "wallet" | "trend" | "tag" }) {
  const paths = {
    ledger: ["M3 7h18v13H3z", "M3 7l2-4h14l2 4", "M7 11h3m-3 4h3m4-4h3m-3 4h3"],
    wallet: ["M4 6h15a2 2 0 0 1 2 2v11H4a2 2 0 0 1-2-2V6a3 3 0 0 1 3-3h12", "M21 11h-6a2 2 0 0 0 0 4h6", "M16 13h.01"],
    trend: ["M3 19h18", "M5 16l5-5 4 3 6-8", "M16 6h4v4", "M5 19v-3m4 3V9m5 10v-5m5 5V7"],
    tag: ["M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4h9l8.6 8.6a.6.6 0 0 1 0 .8Z", "M7.5 7.5h.01"],
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">{paths[name].map((path) => <path key={path} d={path} />)}</svg>;
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <label className="relative inline-flex h-6 w-11 cursor-pointer items-center">
      <input type="checkbox" role="switch" checked={checked} aria-label={label} onChange={onChange} className="peer sr-only" />
      <span className={`absolute inset-0 rounded-full transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-emerald-300 ${checked ? "bg-emerald-500" : "bg-white/20"}`} />
      <span
        className={`pointer-events-none absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : "translate-x-0"}`}
      />
    </label>
  );
}

export default function FinanceCategoriesPage() {
  const router = useRouter();
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const [categories, setCategories] = useState(initialCategories);
  const [rules, setRules] = useState(initialRules);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("All Categories");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = readWorkspaceStorage(categoryStorageKey);
        if (!saved) return;
        const data = JSON.parse(saved) as { categories?: Category[]; rules?: Rule[] };
        if (data.categories) {
          const byId = new Map([...initialCategories, ...data.categories].map((category) => [category.id, category]));
          setCategories(Array.from(byId.values()));
        }
        if (data.rules) setRules(data.rules);
      } catch {
        removeWorkspaceStorage(categoryStorageKey);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const filtered = useMemo(
    () =>
      categories.filter(
        (category) =>
          category.name.toLowerCase().includes(query.toLowerCase()) &&
          (kind === "All Categories" || category.type === kind),
      ),
    [categories, query, kind],
  );
  const expenseCount = categories.filter(
    (category) => category.type === "Expense",
  ).length;
  const incomeCount = categories.filter(
    (category) => category.type === "Income",
  ).length;
  const spendTotal = categories.reduce(
    (sum, category) => sum + category.spend,
    0,
  );
  const slices = categories.filter((category) => category.type === "Expense");
  const slicesTotal = slices.reduce((sum, item) => sum + item.spend, 0);
  const donut = slices
    .reduce<{ cumulative: number; stops: string[] }>(
      (result, category) => {
        const next = result.cumulative + (category.spend / slicesTotal) * 100;
        return {
          cumulative: next,
          stops: [
            ...result.stops,
            `${category.color} ${result.cumulative}% ${next}%`,
          ],
        };
      },
      { cumulative: 0, stops: [] },
    )
    .stops.join(", ");

  return (
    <main className="w-full min-w-0 space-y-2.5 px-3 pb-6 pt-4 text-white sm:px-4 lg:px-[17px]">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[25px] font-bold tracking-tight">Categories</h1>
          <p className="text-sm text-white/60">
            Organize and manage income, expense, and tax accounting categories.
          </p>
        </div>
        <div className="flex gap-2">
          <select
            aria-label="Date range"
            className="h-9 rounded-lg border border-white/[.14] bg-[#191c1e] px-3 text-sm"
          >
            <option>Last 30 Days</option>
            <option>Last 90 Days</option>
            <option>This Year</option>
          </select>
          <button
            data-workspace-button="primary"
            onClick={() => router.push(`/${encodeURIComponent(orgSlug)}/finance/categories/add`)}
            className="h-9 rounded-lg bg-gradient-to-r from-[#35d1a3] to-[#20bd8f] px-4 text-sm font-semibold text-white hover:brightness-110"
          >
            ＋ Add Category
          </button>
        </div>
      </header>
      {notice && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
        >
          {notice}
          <button
            onClick={() => setNotice("")}
            aria-label="Dismiss"
            className="text-lg"
          >
            ×
          </button>
        </div>
      )}

      <section className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        {[
          {
            title: "Total Categories",
            value: categories.length + 17,
            sub: "Active accounting tags",
            color: "emerald",
            icon: "ledger",
          },
          {
            title: "Expense Categories",
            value: expenseCount + 13,
            sub: "85% of total spend",
            color: "rose",
            icon: "wallet",
          },
          {
            title: "Income Categories",
            value: incomeCount + 3,
            sub: "Revenue streams",
            color: "green",
            icon: "trend",
          },
          {
            title: "Uncategorized Items",
            value: 3,
            sub: "Requires tagging",
            color: "amber",
            icon: "tag",
          },
        ].map((card) => (
          <article
            key={card.title}
            className={`${panel} relative min-h-[100px] p-3`}
          >
            <span className="absolute right-3 top-3 rounded-full bg-white/[.08] px-2 py-0.5 text-xs text-white/75">
              {card.value}
            </span>
            <p className="text-sm text-white/75">{card.title}</p>
            <p className="mt-1 text-[25px] font-bold leading-7">
              {card.title === "Total Categories"
                ? card.value
                : card.title === "Expense Categories"
                  ? expenseCount + 13
                  : card.title === "Income Categories"
                    ? incomeCount + 3
                    : card.value}
            </p>
            <p className="mt-1 text-xs text-white/55">{card.sub}</p>
            <span
              className={`absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-lg ${card.color === "emerald" ? "bg-emerald-500/20 text-emerald-300" : card.color === "rose" ? "bg-rose-500/20 text-rose-300" : card.color === "green" ? "bg-green-500/20 text-green-300" : "bg-amber-500/20 text-amber-300"}`}
            >
              <MetricIcon name={card.icon as "ledger" | "wallet" | "trend" | "tag"} />
            </span>
          </article>
        ))}
      </section>

      <section className="grid gap-2.5 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,.8fr)]">
        <article className={`${panel} min-h-[420px] p-3`}>
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <h2 className="text-xl font-medium">
              Category Breakdown &amp; Rules
            </h2>
            <div className="flex gap-2">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Search categories"
                placeholder="Search categories..."
                className="h-8 min-w-0 rounded-md border border-white/[.13] bg-[#202325] px-2 text-xs outline-none placeholder:text-white/45"
              />
              <select
                value={kind}
                onChange={(event) => setKind(event.target.value)}
                aria-label="Filter category type"
                className="h-8 rounded-md border border-white/[.13] bg-[#202325] px-2 text-xs"
              >
                <option>All Categories</option>
                <option>Expense</option>
            <option>Income</option>
            <option>Tax</option>
              </select>
            </div>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[590px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/[.12] text-white/55">
                  <th className="px-2 py-2 font-medium">Category Name</th>
                  <th className="px-2 py-2 font-medium">Type</th>
                  <th className="px-2 py-2 font-medium">Budget Limit in ₹</th>
                  <th className="px-2 py-2 font-medium">Monthly Spend in ₹</th>
                  <th className="px-2 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((category) => (
                  <tr key={category.id} className="border-b border-white/[.1]">
                    <td className="px-2 py-2.5">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="grid h-7 w-7 place-items-center rounded-md bg-white/[.08]"
                          style={{ color: category.color }}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-4 w-4"
                          >
                            <path d={category.icon} />
                          </svg>
                        </span>
                        {category.name}
                      </span>
                    </td>
                    <td className="px-2 py-2.5">
                      <span
                        className={`rounded-md border px-2 py-1 text-xs ${category.type === "Expense" ? "border-rose-300/20 bg-rose-500/15 text-rose-300" : "border-emerald-300/20 bg-emerald-500/15 text-emerald-300"}`}
                      >
                        {category.type}
                      </span>
                    </td>
                    <td className="px-2 py-2.5">{inr(category.budget)}</td>
                    <td className="px-2 py-2.5">{inr(category.spend)}</td>
                    <td className="px-2 py-2.5">
                      <button
                        onClick={async () => {
                          const updated = categories.map((item) => item.id === category.id ? { ...item, active: !item.active } : item);
                          setCategories(updated);
                          if (!(await saveWorkspaceStorage(categoryStorageKey, JSON.stringify({ categories: updated, rules })))) return;
                        }}
                        aria-pressed={category.active}
                        className={`rounded-md px-2 py-1 text-xs ${category.active ? "border border-emerald-300/25 bg-emerald-500/20 text-emerald-300" : "border border-white/10 bg-white/[.07] text-white/55"}`}
                      >
                        {category.active ? "Active" : "Inactive"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <p className="py-8 text-center text-sm text-white/45">
                No categories match your filters.
              </p>
            )}
          </div>
        </article>

        <article className={`${panel} p-3`}>
          <h2 className="text-xl font-medium">Category Spend Distribution</h2>
          <div
            className="mx-auto my-5 grid h-[210px] w-[210px] place-items-center rounded-full"
            style={{ background: `conic-gradient(${donut})` }}
          >
            <div className="grid h-[112px] w-[112px] place-items-center rounded-full bg-[#151819] text-center text-xs text-white/65">
              Total
              <br />
              Expenses
              <br />
              <b className="text-sm text-white">{inr(spendTotal)}</b>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {slices.map((category) => (
              <div
                key={category.id}
                className="flex items-center gap-2 text-xs"
              >
                <i
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ background: category.color }}
                />
                <span className="min-w-0 flex-1 truncate">{category.name}</span>
                <span>{Math.round((category.spend / spendTotal) * 100)}%</span>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className={`${panel} p-3`}>
        <h2 className="text-xl font-medium">Auto-Categorization Rules</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/[.12] text-white/55">
                <th className="px-2 py-2 font-medium">Keyword</th>
                <th className="px-2 py-2 font-medium">Match Type</th>
                <th className="px-2 py-2 font-medium">Destination Category</th>
                <th className="px-2 py-2 text-center font-medium">Status</th>
                <th className="px-2 py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} className="border-b border-white/[.1]">
                  <td className="px-2 py-2.5">{rule.keyword}</td>
                  <td className="px-2 py-2.5">{rule.match}</td>
                  <td className="px-2 py-2.5">{rule.destination}</td>
                  <td className="px-2 py-2.5 text-center">
                    <Toggle
                      checked={rule.active}
                      label={`${rule.keyword} rule active`}
                      onChange={async () => {
                        const updated = rules.map((item) => item.id === rule.id ? { ...item, active: !item.active } : item);
                        setRules(updated);
                        if (!(await saveWorkspaceStorage(categoryStorageKey, JSON.stringify({ categories, rules: updated })))) return;
                      }}
                    />
                  </td>
                  <td className="px-2 py-2.5 text-right">
                    <button
                      onClick={() => {
                        setNotice(`Rule for ${rule.keyword} is ready to edit.`);
                      }}
                      aria-label={`Edit ${rule.keyword} rule`}
                      className="rounded p-1 text-white/55 hover:bg-white/10 hover:text-white"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-4 w-4"
                      >
                        <path d="m4 16-.8 4.8L8 20l11-11-4-4L4 16Zm9-9 4 4" />
                      </svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

    </main>
  );
}
