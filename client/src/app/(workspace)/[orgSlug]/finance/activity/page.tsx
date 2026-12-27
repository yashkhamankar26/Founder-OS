"use client";

import { useState } from "react";
import { field, panel, useWorkflows } from "@/components/workflows/workflow-client";

export default function FinanceActivityPage() {
  const { data, error } = useWorkflows();
  const [query, setQuery] = useState("");
  const rows = data?.financeActivity.filter((row) =>
    [row.kind, row.actor, row.record, row.detail].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <main className="space-y-4 p-4 text-white">
      <header>
        <h1 className="text-2xl font-semibold">Finance Activity</h1>
        <p className="text-sm text-white/65">Review recent expense decisions, recorded payments, and reconciliation history in this workspace.</p>
      </header>
      <section className={panel}>
        <label className="block max-w-sm text-sm">Search activity
          <input type="search" className={field} value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        {error ? <p className="mt-3 text-red-200" role="alert">{error}</p>
          : !rows ? <p className="mt-3" role="status">Loading activity…</p>
          : !rows.length ? <p className="mt-3 text-sm text-white/65">{query ? "No activity matches your search." : "No finance activity is available."}</p>
          : <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead><tr className="text-white/65">{["Date", "Actor", "Action", "Reference", "Details"].map((label) => <th key={label} scope="col" className="px-2 py-2">{label}</th>)}</tr></thead>
              <tbody>{rows.map((row) => (
                <tr key={row.id} className="border-t border-white/10">
                  <td className="px-2 py-2">{row.at.includes("T") ? new Date(row.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : row.at}</td>
                  <td className="px-2 py-2">{row.actor}</td>
                  <td className="px-2 py-2">{row.kind}</td>
                  <td className="px-2 py-2">{row.record}</td>
                  <td className="px-2 py-2">{row.detail}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>}
      </section>
    </main>
  );
}
