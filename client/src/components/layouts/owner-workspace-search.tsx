"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { readCustomers } from "@/app/(workspace)/[orgSlug]/owner/customers/customer-store";
import { readExpenses } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import { readInvoices } from "@/app/(workspace)/[orgSlug]/owner/invoices/invoice-store";
import { readTeam } from "@/app/(workspace)/[orgSlug]/owner/team-store";
import { readTransactions } from "@/app/(workspace)/[orgSlug]/owner/transactions/transaction-store";
import { getWorkspace, subscribe } from "@/lib/workspace-state";

type SearchResult = {
  title: string;
  path: string;
  type: string;
  detail?: string;
  keywords?: Array<string | undefined>;
};

type SearchPage = Pick<SearchResult, "title" | "path" | "keywords">;

const empty: never[] = [];
const noRecords = () => empty;

function normalize(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function findMatches(results: SearchResult[], query: string, limit: number) {
  const terms = query.split(" ");
  return results
    .flatMap((result) => {
      const title = normalize(result.title);
      const fields = normalize([result.title, result.type, result.detail, ...(result.keywords ?? [])].join(" "));
      if (!terms.every((term) => fields.includes(term))) return [];
      const rank = title === query ? 0 : title.startsWith(query) ? 1 : title.includes(query) ? 2 : 3;
      return [{ result, rank }];
    })
    .sort((a, b) => a.rank - b.rank || a.result.title.localeCompare(b.result.title))
    .slice(0, limit)
    .map(({ result }) => result);
}

export default function OwnerWorkspaceSearch({ orgSlug, pages, value, onChange }: {
  orgSlug: string;
  pages: SearchPage[];
  value: string;
  onChange: (value: string) => void;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const activeOption = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const workspace = useSyncExternalStore(subscribe, getWorkspace, () => undefined);
  const customers = useSyncExternalStore(subscribe, readCustomers, noRecords);
  const members = useSyncExternalStore(subscribe, readTeam, noRecords);
  const invoices = useSyncExternalStore(subscribe, readInvoices, noRecords);
  const expenses = useSyncExternalStore(subscribe, readExpenses, noRecords);
  const transactions = useSyncExternalStore(subscribe, readTransactions, noRecords);
  const base = `/${encodeURIComponent(orgSlug)}/owner`;

  const records = useMemo<SearchResult[]>(() => {
    if (workspace?.slug !== orgSlug) return [];

    return [
      ...members.map((member) => ({
        title: member.name, path: `team/${encodeURIComponent(member.id)}`, type: "Team member",
        detail: member.email, keywords: [member.department, member.role],
      })),
      ...customers.map((customer) => ({
        title: customer.company, path: `customers/${encodeURIComponent(customer.id)}`, type: "Customer",
        detail: customer.contact, keywords: [customer.legalName, customer.email, customer.id],
      })),
      ...invoices.map((invoice) => ({
        title: invoice.id, path: `invoices/${encodeURIComponent(invoice.id)}`, type: "Invoice",
        detail: invoice.client, keywords: [invoice.project],
      })),
      ...expenses.map((expense) => ({
        title: expense.description, path: `expenses/${encodeURIComponent(expense.id)}`, type: "Expense",
        detail: [expense.vendor, expense.id].filter(Boolean).join(" · "),
        keywords: [expense.category, expense.submittedBy],
      })),
      ...transactions.map((transaction) => ({
        title: transaction.description,
        path: `transactions?transaction=${encodeURIComponent(transaction.id)}#transaction-list`,
        type: "Transaction",
        detail: transaction.reference ?? `TXN-${transaction.id}`,
        keywords: [transaction.counterparty, transaction.bankReference, transaction.category],
      })),
    ];
  }, [orgSlug, workspace?.slug, members, customers, invoices, expenses, transactions]);

  const query = normalize(value);
  const showResults = open && Boolean(value.trim());
  const groups = useMemo(() => {
    if (!showResults || !query) return [];
    return [
      { title: "Pages", results: findMatches(pages.map((page) => ({ ...page, type: "Page" })), query, 6) },
      { title: "Workspace records", results: findMatches(records, query, 8) },
    ].filter((group) => group.results.length > 0);
  }, [pages, query, records, showResults]);
  const results = groups.flatMap((group) => group.results);
  const activeIndex = Math.min(highlighted, results.length - 1);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        input.current?.focus();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  useEffect(() => {
    activeOption.current?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function openResult(result: SearchResult) {
    setOpen(false);
    setHighlighted(0);
    onChange("");
    input.current?.blur();
    router.push(`${base}/${result.path}`);
  }

  return (
    <form
      role="search"
      className="relative min-w-0 flex-1 sm:w-[222px] sm:flex-none"
      onSubmit={(event) => {
        event.preventDefault();
        if (activeIndex >= 0) openResult(results[activeIndex]);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <div className="flex h-[29px] items-center gap-2 rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[9px] text-[12px] text-white/55 focus-within:border-emerald-400/60">
        <MagnifyingGlassIcon size={15} aria-hidden="true" className="shrink-0" />
        <input
          ref={input}
          role="combobox"
          aria-label="Search owner workspace"
          aria-autocomplete="list"
          aria-keyshortcuts="Control+K Meta+K"
          aria-expanded={showResults}
          aria-controls={showResults ? listId : undefined}
          aria-activedescendant={showResults && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          autoComplete="off"
          value={value}
          placeholder="Search anything..."
          className="min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-white/55"
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            setHighlighted(0);
            setOpen(true);
            onChange(event.currentTarget.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              setHighlighted(0);
            } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              if (!value.trim()) return;
              event.preventDefault();
              setOpen(true);
              if (results.length === 0) return;
              const direction = event.key === "ArrowDown" ? 1 : -1;
              setHighlighted((activeIndex + direction + results.length) % results.length);
            }
          }}
        />
        <kbd className="hidden shrink-0 rounded bg-white/[0.07] px-1.5 py-0.5 text-[10px] sm:block">Ctrl K</kbd>
      </div>
      {showResults && (
        <div className="absolute left-0 top-full z-50 mt-2 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-lg border border-white/[0.13] bg-[#191a1a] shadow-xl sm:left-auto sm:right-0">
          <div id={listId} role="listbox" aria-label="Workspace search results" className="max-h-[min(22rem,55dvh)] overflow-y-auto overscroll-contain p-1.5">
            {groups.map((group) => (
              <div key={group.title} role="group" aria-label={group.title}>
                <p aria-hidden="true" className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-white/50">{group.title}</p>
                {group.results.map((result, index) => {
                  const position = group === groups[0] ? index : groups[0].results.length + index;
                  const active = position === activeIndex;
                  return (
                    <button
                      key={result.path}
                      ref={active ? activeOption : undefined}
                      id={`${listId}-${position}`}
                      type="button"
                      tabIndex={-1}
                      role="option"
                      aria-selected={active}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseMove={() => setHighlighted(position)}
                      onClick={() => openResult(result)}
                      className={`flex w-full min-w-0 items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left ${active ? "bg-emerald-400/[0.13] text-emerald-100" : "text-white/90"}`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium">{result.title}</span>
                        {result.detail && <span className="block truncate text-[11px] text-white/55">{result.detail}</span>}
                      </span>
                      <span className="shrink-0 text-[10px] text-white/50">{result.type}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          {results.length === 0 && <p role="status" className="px-3 pb-3 text-xs text-white/60">No pages or records match your search.</p>}
        </div>
      )}
    </form>
  );
}
