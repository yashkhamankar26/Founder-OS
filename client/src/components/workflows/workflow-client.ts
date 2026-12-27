"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import { refreshWorkspace } from "@/lib/workspace-state";

export type Activity = {
  id: string;
  at: string;
  actor: string;
  text: string;
  invoiceId?: string;
  transactionId?: string;
  expenseId?: string;
};
export type Account = {
  id: string;
  name: string;
  kind: string;
  status: string;
  balance: number;
  openingBalanceDate?: string;
};
export type Invoice = {
  id: string;
  shortId: string;
  client: string;
  amount: number;
  due: string | null;
  issued: string | null;
  outstanding: number;
  currentOutstanding: number;
  paid: number;
  historicalPayment?: { amount: number; date: string | null } | null;
  daysOverdue: number;
  unverified: boolean;
  email: string | null;
  follow?: {
    assignee: string | null;
    next: string | null;
    promise: string | null;
    last?: string;
    notified?: string;
  };
  template: { subject: string; body: string } | null;
  followUpTemplate: { subject: string; body: string } | null;
  payments: {
    id: string | number;
    date: string;
    amount: number;
    reference?: string;
  }[];
  reminders: {
    id: string;
    status: string;
    date: string;
    subject: string;
    body: string;
    to: string;
  }[];
  history: Activity[];
};
export type Plan = {
  from: string;
  to: string;
  available: number | null;
  closing: number | null;
  lowest: number | null;
  upcoming: number;
  missing: string[];
  undated: Omit<Plan["lines"][number], "date">[];
  accounts: (Pick<Account, "id" | "name" | "openingBalanceDate" | "balance"> & {
    balanceUpdatedAt?: string;
  })[];
  days: { date: string; delta: number; closing: number | null }[];
  lines: {
    id: string;
    date: string;
    label: string;
    amount: number;
    source: string;
  }[];
};
export type ScenarioData = {
  id: string;
  name: string;
  receipts: { invoiceId: string; date: string }[];
  spending: { label: string; amount: number; date: string }[];
};
export type Obligation = {
  id: string;
  label: string;
  amount: number;
  date: string;
  cadence: "Once" | "Weekly" | "Monthly";
  expenseId?: string;
  paid?: { date: string; transactionId: string }[];
};
type Cash = { inflow: number; outflow: number; net: number; count: number };
export type WorkflowView = {
  today: string;
  cutoff: string;
  from: string;
  owner: boolean;
  writeBilling: boolean;
  writeFinance: boolean;
  writeExpensePayments: boolean;
  mail: string;
  plan: Plan | null;
  previous: Cash | null;
  expenseActions: { id: string; label: string; amount: number; date: string | null; person: string | null; kind: "approval" | "payment" }[];
  unmatchedEntries: { id: string; reference: string; label: string; amount: number; date: string | null }[];
  financeActivity: { id: string; at: string; actor: string; kind: string; record: string; detail: string }[];
  cash: Cash | null;
  scenarios: (ScenarioData & { forecast: Plan })[];
  obligations: Obligation[];
  accounts: Account[];
  invoices: Invoice[];
  activity: Activity[];
  approvalLimit: number | null;
  matches: {
    id: string;
    description: string;
    amount: number;
    date: string;
    accountId?: string;
  }[];
  paymentsOut: {
    id: string;
    description: string;
    amount: number;
    date: string | null;
  }[];
  bankEntries: {
    id: string;
    description: string;
    amount: number;
    date: string;
    accountId: string;
  }[];
  members: { id: string; name: string }[];
  expenses: { id: string; description: string }[];
  setup:
    | ({ confirmations: Record<string, boolean> } & Record<
        "preferences" | "accounts" | "customers" | "invoices" | "recurring",
        boolean
      >)
    | null;
};

export const panel = "rounded-xl border border-white/10 bg-[#191b1b] p-4";
export const field =
  "mt-1 block w-full rounded-lg border border-white/15 bg-[#101313] px-3 py-2 text-sm text-white";
export const button =
  "inline-flex items-center rounded-lg px-3 py-2 text-sm font-medium";
const formatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});
export function rupees(amount: number | null | undefined) {
  return typeof amount === "number" ? formatter.format(amount) : "Unavailable";
}
export const total = (amounts: number[]) =>
  amounts.reduce((sum, x) => sum + Math.round(x * 100), 0) / 100;

export function useWorkflows(cutoff = "", days = 30) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const workspace = "/" + encodeURIComponent(orgSlug);
  const endpoint = "/workspaces" + workspace + "/workflows";
  const query = new URLSearchParams({
    days: String(days),
    ...(cutoff ? { cutoff } : {}),
  });
  const url = endpoint + "?" + query;
  const [loaded, setLoaded] = useState<{ url: string; data: WorkflowView }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const reload = useCallback(async () => {
    const data = await api<WorkflowView>(url);
    setLoaded({ url, data });
  }, [url]);
  useEffect(() => {
    let abandoned = false;
    void api<WorkflowView>(url).then(
      (data) => {
        if (!abandoned) setLoaded({ url, data });
      },
      (failure) => {
        if (!abandoned) setError(errorMessage(failure));
      },
    );
    return () => {
      abandoned = true;
    };
  }, [url]);
  async function action(input: Record<string, unknown>) {
    setError("");
    setBusy(true);
    try {
      await api(endpoint + "/actions", "POST", input);
      await reload();
      await refreshWorkspace();
      return true;
    } catch (failure) {
      setError(errorMessage(failure));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return {
    data: loaded?.url === url ? loaded.data : undefined,
    error,
    setError,
    busy,
    action,
    endpoint,
    workspace,
  };
}
