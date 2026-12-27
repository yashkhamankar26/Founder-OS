"use client";

import Link from "next/link";
import { useState } from "react";
import { currency } from "@/lib/workspace-finance";
import { button, panel, useWorkflows } from "@/components/workflows/workflow-client";

const labels = {
  approval: "Awaiting your approval",
  payment: "Approved / awaiting payment",
  collection: "Collection follow-up",
  scheduled: "Scheduled payment due",
  bank: "Unmatched bank entry",
  missing: "Missing expected date",
};
type Kind = keyof typeof labels;
type Item = {
  kind: Kind;
  id: string;
  label: string;
  amount: number;
  date: string | null;
  person?: string | null;
  urgent: boolean;
  href: string;
};

export function FinanceActionCentre() {
  const { workspace, data, error } = useWorkflows();
  const [type, setType] = useState("all");
  const [urgency, setUrgency] = useState("all");
  const base = workspace + "/finance";
  const forecast = base + "/cash-flow/forecast";
  const items: Item[] = [];

  if (data) {
    const weekEnd = new Date(Date.parse(data.today) + 6 * 86_400_000).toISOString().slice(0, 10);
    for (const row of data.expenseActions) {
      items.push({ ...row, urgent: row.kind === "payment" && !!row.date && row.date <= data.today,
        href: base + "/expenses/" + encodeURIComponent(row.id) });
    }
    for (const row of data.invoices) {
      if (!row.currentOutstanding || !row.follow?.next || row.follow.next > data.today) continue;
      items.push({ kind: "collection", id: row.id, label: row.client, amount: row.currentOutstanding, date: row.follow.next,
        person: data.members.find(({ id }) => id === row.follow?.assignee)?.name, urgent: true,
        href: base + "/collections?invoice=" + encodeURIComponent(row.id) });
    }
    for (const row of data.plan?.lines ?? []) {
      if (row.source !== "obligation" || row.date > weekEnd) continue;
      items.push({ ...row, id: row.id + "/" + row.date, amount: Math.abs(row.amount), kind: "scheduled",
        urgent: row.date <= data.today, href: forecast + "#scheduled" });
    }
    for (const row of data.unmatchedEntries) {
      items.push({ ...row, id: row.reference || row.id, kind: "bank", urgent: false,
        href: base + "/reconciliation?entry=" + encodeURIComponent(row.id) });
    }
    for (const row of data.plan?.undated ?? []) {
      items.push({ ...row, date: null, kind: "missing", urgent: true, href: forecast + "#forecast-sources" });
    }
  }
  const filtered = items.filter((row) => (type === "all" || type === row.kind) &&
    (urgency === "all" || row.urgent === (urgency === "urgent")))
    .sort((a, b) => Number(b.urgent) - Number(a.urgent) || (a.date ?? "").localeCompare(b.date ?? ""));

  return (
    <section className={panel + " mb-3 space-y-3"} aria-labelledby="finance-action-centre">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="finance-action-centre" className="font-semibold">Today’s Action Centre</h2>
          <p className="text-xs text-white/65">{data ? data.today + " · " + items.length + " items" : "Finance tasks for this workspace"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Action type" value={type} onChange={(event) => setType(event.target.value)} className={button + " scheme-dark"}>
            <option value="all">All action types</option>
            {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <select aria-label="Urgency" value={urgency} onChange={(event) => setUrgency(event.target.value)} className={button + " scheme-dark"}>
            <option value="all">All urgency levels</option>
            <option value="urgent">Urgent</option>
            <option value="routine">Routine</option>
          </select>
        </div>
      </div>
      {error ? <p role="alert" className="text-sm text-red-200">{error}</p>
        : !data ? <p role="status" className="text-sm text-white/65">Loading finance tasks…</p>
        : !filtered.length ? (
          <p className="text-sm text-white/65">{items.length ? "No tasks match these filters." : "You’re caught up on the finance tasks you can access."}{" "}
            {items.length ? <button className="underline" onClick={() => { setType("all"); setUrgency("all"); }}>Clear filters</button>
              : data.plan && <Link className="underline" href={forecast}>Review cash forecast</Link>}
          </p>
        ) : (
          <ul className="max-h-80 divide-y divide-white/10 overflow-y-auto">
            {filtered.map((row) => (
              <li key={row.kind + ":" + row.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div>
                  <p className="font-medium">{row.label} <span className="text-xs text-white/55">· {row.id}</span></p>
                  <p className="text-xs text-white/65">{labels[row.kind]} · {row.date ?? "Date unavailable"} · {row.person ?? "Unassigned"}</p>
                </div>
                <div className="flex items-center gap-3">
                  {row.urgent && <span className="text-xs text-amber-200">Urgent</span>}
                  <span>{currency(row.amount)}</span>
                  <Link href={row.href} className={button} aria-label={`Open ${row.label} ${row.id}`}>Open</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}
