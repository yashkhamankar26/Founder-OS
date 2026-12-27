"use client";

import { readResource, saveResource, subscribe, transferFunds as requestTransfer } from "@/lib/workspace-state";
import { cashSeries, currency, currentDate, financePeriodSummary, useWorkspaceFinance } from "@/lib/workspace-finance";

import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";

type AccountKind = "Bank" | "Petty Cash" | "Wallet" | "Fixed Deposit";
type Account = {
  id: string;
  name: string;
  kind: AccountKind;
  lastFour: string;
  balance: number;
  status: "Active" | "Locked";
  institution: string;
};
type Movement = {
  id: string;
  description: string;
  date: string;
  amount: number;
  status: string;
  kind: "Bank Transfers" | "Petty Cash" | "Deposits";
};
type Modal = "account" | "transfer" | "ledger" | null;

const storageKey = "founder-os-finance-cash-accounts";
const emptyCash: { accounts: Account[]; movements: Movement[] } = { accounts: [], movements: [] };
const panel =
  "rounded-[10px] border border-white/[.11] bg-[linear-gradient(145deg,#171a1b,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.14)]";
const formatMoney = (value: number) =>
  `₹${Math.round(value).toLocaleString("en-IN")}`;

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: "bank" | "wallet" | "shield" | "plus" | "search" | "close" | "arrow";
  className?: string;
}) {
  const shapes = {
    bank: (
      <>
        <path d="m3 9 9-6 9 6M5 10v8m4-8v8m6-8v8m4-8v8M3 21h18M2 18h20" />
        <path d="M12 3v2" />
      </>
    ),
    wallet: (
      <>
        <path d="M4 6.5h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h13" />
        <path d="M16 13h5m-5 0a2 2 0 1 0 0 .01" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    plus: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="7.2" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14m-6-6 6 6-6 6" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {shapes[name]}
    </svg>
  );
}

export default function FinanceAccountsPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const { accounts, movements } = useSyncExternalStore(subscribe, () => readResource(storageKey, emptyCash), () => emptyCash);
  const finance = useWorkspaceFinance();
  const { transactions } = finance;
  const monthlyCash = financePeriodSummary(finance, "Last 30 Days");
  const [movementSearch, setMovementSearch] = useState("");
  const [cashRange, setCashRange] = useState<"3M" | "6M" | "1Y">("6M");
  const [filter, setFilter] = useState("All");
  const [modal, setModal] = useState<Modal>(null);
  const [selectedAccount] = useState<Account | null>(null);
  const [notice, setNotice] = useState("");
  const [accountName, setAccountName] = useState("");
  const [institution, setInstitution] = useState("");
  const [lastFour, setLastFour] = useState("");
  const [openingBalance, setOpeningBalance] = useState("");
  const [accountKind, setAccountKind] = useState<AccountKind>("Bank");
  const [fromAccount, setFromAccount] = useState(accounts[0]?.id ?? "");
  const [toAccount, setToAccount] = useState(accounts[1]?.id ?? "");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferNote, setTransferNote] = useState("");
  const [error, setError] = useState("");



  const total = useMemo(
    () => accounts.reduce((sum, account) => sum + account.balance, 0),
    [accounts],
  );
  const operating = useMemo(
    () =>
      accounts
        .filter((account) => account.kind === "Bank")
        .reduce((sum, account) => sum + account.balance, 0),
    [accounts],
  );
  const wallets = useMemo(
    () =>
      accounts
        .filter(
          (account) =>
            account.kind === "Petty Cash" || account.kind === "Wallet",
        )
        .reduce((sum, account) => sum + account.balance, 0),
    [accounts],
  );
  const reserves = useMemo(
    () =>
      accounts
        .filter((account) => account.kind === "Fixed Deposit")
        .reduce((sum, account) => sum + account.balance, 0),
    [accounts],
  );
  const visibleMovements = movements.filter(
    (item) =>
      (filter === "All" || item.kind === filter) &&
      `${item.id} ${item.description}`
        .toLowerCase()
        .includes(movementSearch.trim().toLowerCase()),
  );
  const count = cashRange === "3M" ? 3 : cashRange === "6M" ? 6 : 12;
  const cashFlow = cashSeries(transactions, count * 30, count).map((row) => ({ month: row.label, in: row.income / 100000, out: row.expenses / 100000 }));

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function addAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(openingBalance.replaceAll(",", ""));
    if (
      !accountName.trim() ||
      !institution.trim() ||
      !Number.isFinite(value) ||
      value < 0
    ) {
      setError(
        "Enter the account name, institution, and a valid opening balance.",
      );
      return;
    }
    const account: Account = {
      id: `ACC-${String(Date.now()).slice(-6)}`,
      name: accountName.trim(),
      institution: institution.trim(),
      lastFour: lastFour.trim(),
      balance: value,
      kind: accountKind,
      status: "Active",
    };
    if (!(await saveResource(storageKey, { accounts: [...accounts, account], movements }))) return;
    setAccountName("");
    setInstitution("");
    setLastFour("");
    setOpeningBalance("");
    setAccountKind("Bank");
    setError("");
    setModal(null);
    announce(`${account.name} added.`);
  }

  async function transferFunds(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(transferAmount.replaceAll(",", ""));
    const source = accounts.find((item) => item.id === fromAccount);
    const destination = accounts.find((item) => item.id === toAccount);
    if (
      !source ||
      !destination ||
      source.id === destination.id ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setError("Choose different accounts and enter a valid amount.");
      return;
    }
    if (source.balance < amount) {
      setError("The source account does not have enough available cash.");
      return;
    }
    if (!(await requestTransfer({ id: "TRF-" + crypto.randomUUID().slice(0, 12), fromId: source.id, toId: destination.id, amount, date: currentDate(), purpose: transferNote }))) return;
    setModal(null);
    setError("");
    setTransferAmount("");
    setTransferNote("");
    announce(`Transfer of ${formatMoney(amount)} completed.`);
  }

  return (
    <div className="w-full min-w-0 px-3 pb-6 pt-4 sm:px-4 lg:px-[17px]">
      <style jsx global>{`
        @keyframes cash-line-draw { to { stroke-dashoffset: 0; } }
        @keyframes cash-area-rise { from { opacity: .08; transform: scaleY(.08); } to { opacity: 1; transform: scaleY(1); } }
        @keyframes cash-bar-rise { from { transform: scaleY(.04); opacity: .35; } to { transform: scaleY(1); opacity: 1; } }
        .cash-chart-line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: cash-line-draw 1.45s ease-out forwards; }
        .cash-chart-area { transform-origin: bottom; animation: cash-area-rise .8s ease-out both; }
        .cash-flow-bar { transform-origin: bottom; animation: cash-bar-rise .7s cubic-bezier(.2,.8,.2,1) both; }
        @media (prefers-reduced-motion: reduce) { .cash-chart-line, .cash-chart-area, .cash-flow-bar { animation: none; stroke-dashoffset: 0; transform: none; opacity: 1; } }
      `}</style>
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="mb-1 text-[12px] text-white/55">
            Finance Dashboard <span className="mx-1">/</span>
            <span className="text-white/80">Accounts &amp; Cash</span>
          </div>
          <h1 className="text-[23px] font-bold tracking-tight sm:text-[26px]">
            Accounts &amp; Cash
          </h1>
          <p className="mt-0.5 text-[13px] text-white/60">
            Manage company bank accounts, cash reserves, and liquidity balances.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Date range"
            className="h-9 rounded-lg border border-white/[.13] bg-[#171a1c] px-3 text-[13px] text-white"
          >
            <option>Last 30 Days</option>
            <option>This Month</option>
            <option>Last 90 Days</option>
          </select>
          <button
            data-workspace-button="primary"
            onClick={() => router.push(`/${encodeURIComponent(orgSlug)}/finance/accounts/add`)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#35d1a3] to-[#20bd8f] px-3 text-[13px] font-semibold text-white hover:brightness-110"
          >
            <Icon name="plus" className="h-4 w-4" />
            Add Account
          </button>
        </div>
      </header>
      {notice && (
        <div
          role="status"
          className="mb-3 rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-[13px] text-emerald-200"
        >
          {notice}
        </div>
      )}
      <section className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "Total Cash & Bank Balance",
            value: formatMoney(total),
            detail: "+₹3,50,000 this month",
            icon: "bank",
            tone: "green",
          },
          {
            title: "Operating Bank Accounts",
            value: formatMoney(operating),
            detail: `${accounts.filter((item) => item.kind === "Bank" && item.status === "Active").length} active accounts`,
            icon: "bank",
            tone: "blue",
          },
          {
            title: "Petty Cash & Wallets",
            value: formatMoney(wallets),
            detail: "Office & digital wallets",
            icon: "wallet",
            tone: "purple",
          },
          {
            title: "Fixed Deposits & Reserves",
            value: formatMoney(reserves),
            detail: "4.5% avg yield",
            icon: "shield",
            tone: "amber",
          },
        ].map((item) => (
          <article
            key={item.title}
            className={`${panel} flex min-h-[82px] items-center justify-between gap-2 p-3`}
          >
            <div className="min-w-0">
              <p className="truncate text-[12px] text-white/65">{item.title}</p>
              <p className="mt-1 text-[21px] font-semibold leading-6">
                {item.value}
              </p>
              <p
                className={`mt-1 text-[11px] ${item.tone === "green" ? "text-emerald-300" : item.tone === "blue" ? "text-blue-300" : item.tone === "amber" ? "text-amber-300" : "text-white/60"}`}
              >
                {item.detail}
              </p>
            </div>
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${item.tone === "green" ? "bg-emerald-500/15 text-emerald-300" : item.tone === "blue" ? "bg-blue-500/15 text-blue-300" : item.tone === "amber" ? "bg-amber-500/15 text-amber-300" : "bg-violet-500/15 text-violet-300"}`}
            >
              {item.icon === "bank" ||
              item.icon === "wallet" ||
              item.icon === "shield" ? (
                <Icon name={item.icon} />
              ) : (
                item.icon
              )}
            </span>
          </article>
        ))}
      </section>

      <div className="grid gap-2.5 xl:grid-cols-[1.18fr_.92fr]">
        <section className={`${panel} p-3`}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-[17px] font-semibold">
              Connected Bank &amp; Cash Accounts
            </h2>
            <span className="text-[11px] text-white/45">
              {accounts.length} accounts
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {accounts.map((account) => (
              <article
                key={account.id}
                className="overflow-hidden rounded-[9px] border border-white/[.12] bg-[#141718]"
              >
                <div className="p-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h3 className="text-[15px] font-medium">{account.name}</h3>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[12px] text-white/55">
                    {account.lastFour && <span>•••• {account.lastFour}</span>}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] ${account.status === "Active" ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-white/65"}`}
                    >
                      {account.status}
                    </span>
                  </div>
                  <p className="mt-2 text-[23px] font-semibold leading-7">
                    {formatMoney(account.balance)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-white/40">
                    {account.institution} · {account.kind}
                  </p>
                </div>
                <div className="flex border-t border-white/[.1] px-3 py-2 text-[12px]">
                  <button
                    onClick={() => router.push(`/${encodeURIComponent(orgSlug)}/finance/accounts/${encodeURIComponent(account.id)}/ledger`)}
                    className="text-blue-300 hover:text-blue-200"
                  >
                    View Ledger
                  </button>
                  <button
                    onClick={() => {
                      router.push(
                        `/${encodeURIComponent(orgSlug)}/finance/accounts/transfer?from=${encodeURIComponent(account.id)}`,
                      );
                    }}
                    className="ml-auto inline-flex items-center gap-1 text-blue-300 hover:text-blue-200"
                  >
                    Transfer Funds <span aria-hidden="true">↗</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className={`${panel} p-3`}>
          <h2 className="text-[17px] font-semibold">
            Liquidity &amp; Cash Trend
          </h2>
          <div className="mt-2 flex gap-3 text-[12px] text-white/65">
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              Total Liquidity
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full bg-violet-400" />
              Operating Cash
            </span>
          </div>
          <div className="mt-1 h-[230px] w-full">
            <svg
              viewBox="0 0 440 230"
              preserveAspectRatio="none"
              className="h-full w-full overflow-visible"
              role="img"
              aria-label="Liquidity and operating cash trend from July to December"
            >
              <defs>
                <linearGradient id="liquidity-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#32d3a0" stopOpacity=".78" />
                  <stop offset="100%" stopColor="#32d3a0" stopOpacity=".04" />
                </linearGradient>
                <linearGradient id="operating-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#9c66ed" stopOpacity=".7" />
                  <stop offset="100%" stopColor="#9c66ed" stopOpacity=".04" />
                </linearGradient>
              </defs>
              <path
                key="liquidity-area"
                className="cash-chart-area"
                d="M0 193 C20 144 25 87 44 89 C64 91 64 139 87 128 C112 115 140 111 165 102 C193 91 203 87 220 78 C244 65 253 37 276 40 C299 43 317 72 342 80 C367 89 380 49 397 37 C416 24 429 49 440 76 L440 210 L0 210Z"
                fill="url(#liquidity-fill)"
              />
              <path
                key="liquidity-line"
                className="cash-chart-line"
                pathLength="1"
                d="M0 193 C20 144 25 87 44 89 C64 91 64 139 87 128 C112 115 140 111 165 102 C193 91 203 87 220 78 C244 65 253 37 276 40 C299 43 317 72 342 80 C367 89 380 49 397 37 C416 24 429 49 440 76"
                fill="none"
                stroke="#53d5a7"
                strokeWidth="2.5"
                strokeDasharray="1"
                strokeDashoffset="1"
              />
              <path
                key="operating-area"
                className="cash-chart-area"
                d="M0 193 C22 184 31 168 45 168 C66 169 67 187 90 178 C112 168 122 171 144 161 C169 149 183 151 205 161 C226 171 232 166 246 148 C264 127 276 131 294 137 C315 144 332 161 352 155 C374 149 383 135 401 133 C419 132 430 156 440 163 L440 210 L0 210Z"
                fill="url(#operating-fill)"
              />
              <path
                key="operating-line"
                className="cash-chart-line"
                pathLength="1"
                d="M0 193 C22 184 31 168 45 168 C66 169 67 187 90 178 C112 168 122 171 144 161 C169 149 183 151 205 161 C226 171 232 166 246 148 C264 127 276 131 294 137 C315 144 332 161 352 155 C374 149 383 135 401 133 C419 132 430 156 440 163"
                fill="none"
                stroke="#aa79f0"
                strokeWidth="2.3"
                strokeDasharray="1"
                strokeDashoffset="1"
              />
              <path d="M0 210H440" stroke="white" strokeOpacity=".15" />
              <g fill="#fff" fillOpacity=".58" fontSize="11">
                <text x="28" y="226">
                  Jul
                </text>
                <text x="104" y="226">
                  Aug
                </text>
                <text x="180" y="226">
                  Sep
                </text>
                <text x="256" y="226">
                  Oct
                </text>
                <text x="332" y="226">
                  Nov
                </text>
                <text x="416" y="226">
                  Dec
                </text>
              </g>
              <text x="352" y="30" fill="white" fontSize="13">
                {(total / 100000).toFixed(1)}L
              </text>
            </svg>
          </div>
          <div className="mt-1 flex justify-between border-t border-white/10 pt-2 text-[12px]">
            <span>
              30-Day Inflow: <b className="text-emerald-300">+{currency(monthlyCash.income)}</b>
            </span>
            <span>
              30-Day Outflow: <b className="text-red-300">{currency(monthlyCash.outgoing)}</b>
            </span>
          </div>
        </section>
      </div>

      <section className={`${panel} mt-2.5 p-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold">Monthly Inflows &amp; Outflows</h2>
            <p className="mt-0.5 text-[11px] text-white/50">Cash movement comparison, in lakhs</p>
          </div>
          <div className="flex gap-1 rounded-lg border border-white/10 bg-black/10 p-0.5">
            {(["3M", "6M", "1Y"] as const).map((range) => (
              <button key={range} onClick={() => setCashRange(range)} className={`rounded-md px-3 py-1 text-[11px] ${cashRange === range ? "bg-white/[.12] text-white" : "text-white/55 hover:text-white"}`}>
                {range}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2 flex gap-4 text-[11px] text-white/65">
          <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />Cash In</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-violet-400" />Cash Out</span>
        </div>
        <div className={`mt-3 grid h-[155px] ${cashRange === "1Y" ? "grid-cols-6 sm:grid-cols-12" : cashRange === "3M" ? "grid-cols-3" : "grid-cols-6"} items-end gap-3 border-b border-white/[.12] px-3 sm:px-8`}>
          {cashFlow.map((month, index) => (
            <div key={`${cashRange}-${month.month}`} className="flex h-full flex-col items-center justify-end gap-2">
              <div className="flex h-[125px] items-end gap-1.5">
                {([
                  { key: "in", value: month.in, color: "from-[#48dca7] to-[#199d78]" },
                  { key: "out", value: month.out, color: "from-[#b185f2] to-[#7552b9]" },
                ]).map((bar, barIndex) => (
                  <div key={bar.key} title={`${bar.key === "in" ? "Cash in" : "Cash out"}: ₹${bar.value}L`} className={`cash-flow-bar w-4 rounded-t-[4px] bg-gradient-to-t ${bar.color} shadow-[0_0_12px_rgba(56,211,159,.12)] transition-[height] duration-500 sm:w-7`} style={{ height: `${Math.max(8, (bar.value / 15) * 100)}%`, animationDelay: `${index * 75 + barIndex * 45}ms` }} />
                ))}
              </div>
              <span className="pb-1 text-[10px] text-white/55">{month.month}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-white/65">
          <span>Inflow total: <b className="text-emerald-300">₹{cashFlow.reduce((sum, month) => sum + month.in, 0).toFixed(1)}L</b></span>
          <span>Outflow total: <b className="text-violet-300">₹{cashFlow.reduce((sum, month) => sum + month.out, 0).toFixed(1)}L</b></span>
        </div>
      </section>

      <section className={`${panel} mt-2.5 p-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold">
            Recent Cash Movements &amp; Transfers
          </h2>
          <label className="flex h-8 items-center gap-2 rounded-lg border border-white/10 bg-black/10 px-2.5 text-white/45">
            <Icon name="search" className="h-4 w-4" />
            <input
              aria-label="Search accounts and transactions"
              value={movementSearch}
              onChange={(event) => setMovementSearch(event.target.value)}
              placeholder="Search accounts, transactions..."
              className="w-[165px] bg-transparent text-xs text-white outline-none placeholder:text-white/45"
            />
          </label>
        </div>
        <div className="mt-2 flex gap-1 border-b border-white/[.1]">
          {["All", "Bank Transfers", "Petty Cash", "Deposits"].map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`rounded-t-md px-2.5 py-1.5 text-[12px] ${filter === item ? "border border-b-0 border-white/15 bg-white/[.08] text-white" : "text-white/60 hover:text-white"}`}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="divide-y divide-white/[.1]">
          {visibleMovements.map((movement) => (
            <div
              key={movement.id}
              className="grid min-h-[44px] grid-cols-[80px_minmax(120px,1fr)_minmax(95px,150px)_minmax(90px,120px)_auto] items-center gap-2 px-2.5 text-[13px]"
            >
              <span className="text-white/75">{movement.id}</span>
              <span className="truncate">{movement.description}</span>
              <span className="text-white/75">{movement.date}</span>
              <span
                className={`text-right font-medium ${movement.amount >= 0 ? "text-emerald-300" : "text-red-300"}`}
              >
                {movement.amount >= 0 ? "+" : ""}
                {formatMoney(movement.amount)}
              </span>
              <span
                className={`justify-self-end rounded-md px-2 py-1 text-[10px] ${movement.status === "Completed" || movement.status === "Credited" ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"}`}
              >
                {movement.status}
              </span>
            </div>
          ))}
          {visibleMovements.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-white/50">
              No movements in this category.
            </p>
          )}
        </div>
      </section>

      {modal && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setModal(null);
              setError("");
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cash-dialog-title"
            className="w-full max-w-lg rounded-xl border border-white/15 bg-[#171a1b] p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 id="cash-dialog-title" className="text-lg font-semibold">
                  {modal === "account"
                    ? "Add cash account"
                    : modal === "transfer"
                      ? "Transfer funds"
                      : `${selectedAccount?.name} ledger`}
                </h2>
                <p className="mt-1 text-xs text-white/55">
                  {modal === "account"
                    ? "Connect a bank, wallet, or reserve account."
                    : modal === "transfer"
                      ? "Move funds between your active accounts."
                      : `Current balance ${formatMoney(selectedAccount?.balance ?? 0)}`}
                </p>
              </div>
              <button
                onClick={() => {
                  setModal(null);
                  setError("");
                }}
                aria-label="Close"
                className="rounded p-1 text-white/60 hover:bg-white/10"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
            {error && (
              <p
                role="alert"
                className="mb-3 rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2 text-xs text-red-200"
              >
                {error}
              </p>
            )}
            {modal === "account" && (
              <form onSubmit={addAccount} className="space-y-3">
                <label className="block text-xs text-white/70">
                  Account name
                  <input
                    autoFocus
                    required
                    value={accountName}
                    onChange={(event) => setAccountName(event.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#101313] px-3 text-sm text-white outline-none focus:border-emerald-400/60"
                    placeholder="e.g. HDFC Current Account"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs text-white/70">
                    Institution
                    <input
                      required
                      value={institution}
                      onChange={(event) => setInstitution(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#101313] px-3 text-sm text-white outline-none focus:border-emerald-400/60"
                      placeholder="Bank or provider"
                    />
                  </label>
                  <label className="block text-xs text-white/70">
                    Account type
                    <select
                      value={accountKind}
                      onChange={(event) =>
                        setAccountKind(event.target.value as AccountKind)
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#101313] px-2 text-sm text-white outline-none"
                    >
                      {["Bank", "Petty Cash", "Wallet", "Fixed Deposit"].map(
                        (item) => (
                          <option key={item}>{item}</option>
                        ),
                      )}
                    </select>
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs text-white/70">
                    Last 4 digits
                    <input
                      inputMode="numeric"
                      maxLength={4}
                      value={lastFour}
                      onChange={(event) =>
                        setLastFour(event.target.value.replace(/\D/g, ""))
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#101313] px-3 text-sm text-white outline-none"
                      placeholder="4821"
                    />
                  </label>
                  <label className="block text-xs text-white/70">
                    Opening balance
                    <input
                      required
                      min="0"
                      type="number"
                      value={openingBalance}
                      onChange={(event) =>
                        setOpeningBalance(event.target.value)
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#101313] px-3 text-sm text-white outline-none"
                      placeholder="0"
                    />
                  </label>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    data-workspace-button="secondary"
                    type="button"
                    onClick={() => setModal(null)}
                    className="h-9 rounded-lg border border-white/15 px-4 text-sm text-white hover:bg-white/[.06]"
                  >
                    Cancel
                  </button>
                  <button data-workspace-button="primary" className="h-9 rounded-lg bg-[#28c694] px-4 text-sm font-semibold text-white">
                    Add Account
                  </button>
                </div>
              </form>
            )}
            {modal === "transfer" && (
              <form onSubmit={transferFunds} className="space-y-3">
                <label className="block text-xs text-white/70">
                  From account
                  <select
                    value={fromAccount}
                    onChange={(event) => setFromAccount(event.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#101313] px-2 text-sm text-white"
                  >
                    {accounts
                      .filter((account) => account.status === "Active")
                      .map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.name} · {formatMoney(account.balance)}
                        </option>
                      ))}
                  </select>
                </label>
                <div className="flex justify-center text-emerald-300">
                  <Icon name="arrow" />
                </div>
                <label className="block text-xs text-white/70">
                  To account
                  <select
                    value={toAccount}
                    onChange={(event) => setToAccount(event.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#101313] px-2 text-sm text-white"
                  >
                    {accounts
                      .filter((account) => account.status === "Active")
                      .map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.name}
                        </option>
                      ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs text-white/70">
                    Amount (INR)
                    <input
                      autoFocus
                      required
                      type="number"
                      min="1"
                      value={transferAmount}
                      onChange={(event) =>
                        setTransferAmount(event.target.value)
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#101313] px-3 text-sm text-white"
                      placeholder="0"
                    />
                  </label>
                  <label className="block text-xs text-white/70">
                    Reference / note
                    <input
                      value={transferNote}
                      onChange={(event) => setTransferNote(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#101313] px-3 text-sm text-white"
                      placeholder="Optional"
                    />
                  </label>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    data-workspace-button="secondary"
                    type="button"
                    onClick={() => setModal(null)}
                    className="h-9 rounded-lg border border-white/15 px-4 text-sm text-white hover:bg-white/[.06]"
                  >
                    Cancel
                  </button>
                  <button data-workspace-button="primary" className="h-9 rounded-lg bg-[#28c694] px-4 text-sm font-semibold text-white">
                    Complete Transfer
                  </button>
                </div>
              </form>
            )}
            {modal === "ledger" && selectedAccount && (
              <>
                <div className="mt-3 divide-y divide-white/10 rounded-lg border border-white/10 px-3">
                  {movements
                    .filter(
                      (movement) =>
                        movement.description
                          .toLowerCase()
                          .includes(
                            selectedAccount.name.split(" ")[0].toLowerCase(),
                          ) ||
                        movement.id.startsWith("INV") ||
                        movement.id.startsWith("EXP"),
                    )
                    .slice(0, 5)
                    .map((movement) => (
                      <div
                        key={movement.id}
                        className="flex items-center justify-between gap-3 py-3 text-sm"
                      >
                        <span>
                          <b className="mr-2 text-white/55">{movement.id}</b>
                          {movement.description}
                          <small className="mt-1 block text-xs text-white/45">
                            {movement.date}
                          </small>
                        </span>
                        <span
                          className={
                            movement.amount >= 0
                              ? "text-emerald-300"
                              : "text-red-300"
                          }
                        >
                          {movement.amount >= 0 ? "+" : ""}
                          {formatMoney(movement.amount)}
                        </span>
                      </div>
                    ))}
                  <div className="flex items-center justify-between py-3 text-sm font-semibold">
                    <span>Current Balance</span>
                    <span>{formatMoney(selectedAccount.balance)}</span>
                  </div>
                </div>
                <div className="mt-4 flex justify-end">
                  <button
                    data-workspace-button="secondary"
                    onClick={() => {
                      setModal(null);
                      router.push(
                        `/${encodeURIComponent(orgSlug)}/finance/transactions`,
                      );
                    }}
                    className="h-9 rounded-lg border border-white/15 px-4 text-sm text-white hover:bg-white/[.06]"
                  >
                    Open Transactions
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
