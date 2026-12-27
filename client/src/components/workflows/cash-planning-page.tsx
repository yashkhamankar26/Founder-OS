"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  CalendarBlankIcon,
  CalendarPlusIcon,
  FolderSimpleIcon,
  PlusCircleIcon,
  StackIcon,
  TrendUpIcon,
  WalletIcon,
  type Icon,
} from "@phosphor-icons/react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import {
  button,
  field,
  panel,
  rupees,
  useWorkflows,
  type Obligation,
  type Plan,
  type ScenarioData,
  type WorkflowView,
} from "./workflow-client";

const ownerPanel = "min-w-0 rounded-xl border border-white/[0.12] bg-[#141414] px-4 py-[15px] sm:px-[17px]";
const ownerPrimary = "inline-flex min-h-10 shrink-0 items-center justify-center gap-2.5 rounded-[10px] border border-[#1a743c] bg-[#14622f] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1b7139] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";
const ownerPanelHeader = "flex flex-wrap justify-between gap-x-4 gap-y-3";

function CashPlanIcon({ icon: Icon }: { icon: Icon }) {
  return (
    <span className="grid size-[53px] shrink-0 place-items-center rounded-xl bg-[#272727] text-white">
      <Icon size={29} weight="bold" aria-hidden="true" />
    </span>
  );
}

function CashPlanHeading({ icon, title, children }: { icon?: Icon; title: string; children?: ReactNode }) {
  return (
    <div className={icon ? "flex min-w-0 items-start gap-3.5 sm:gap-[22px]" : undefined}>
      {icon && <CashPlanIcon icon={icon} />}
      <div className="min-w-0">
        <h2 className={icon ? "text-[18px] leading-6 font-bold tracking-[-0.015em]" : "font-semibold"}>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function ForecastDays({
  plan,
  comparison,
  owner = false,
}: {
  plan: Plan;
  comparison?: Plan;
  owner?: boolean;
}) {
  return (
    <div className={owner ? "max-h-[306px] overflow-auto rounded-sm focus-visible:outline-2 focus-visible:outline-emerald-400" : "max-h-96 overflow-auto"}
      tabIndex={owner ? 0 : undefined} role={owner ? "region" : undefined} aria-label={owner ? "Daily cash forecast" : undefined}>
      <table className={`w-full text-left text-sm ${owner ? "min-w-[480px] table-fixed tabular-nums" : ""}`}>
        <thead className={owner ? "sticky top-0 bg-[#141414]" : "sticky top-0 bg-[#191b1b]"}>
          <tr className={owner ? "[&>th]:h-[34px] [&>th]:px-4 [&>th]:font-semibold" : "[&>th]:p-2"}>
            <th scope="col" className={owner && !comparison ? "w-[31%]" : undefined}>Date</th>
            <th scope="col" className={owner && !comparison ? "w-[36%]" : undefined}>{owner ? "Net Movement" : "Net movement"}</th>
            <th scope="col">{owner ? "Base Closing" : "Base closing"}</th>
            {comparison && <th scope="col">{owner ? "Scenario Closing" : "Scenario closing"}</th>}
          </tr>
        </thead>
        <tbody>
          {plan.days.map((row, index) => (
            <tr className={`border-t border-white/10 ${owner ? "[&>td]:h-[34px] [&>td]:px-4" : "[&>td]:p-2"}`} key={row.date}>
              <td>{row.date}</td>
              <td>{rupees(row.delta)}</td>
              <td className={(row.closing ?? 0) < 0 ? "text-rose-300" : undefined}>
                {rupees(row.closing)}
              </td>
              {comparison && (
                <td>
                  {rupees(comparison.days[index].closing)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
type Action = (input: Record<string, unknown>) => Promise<boolean>;

function ObligationForm({
  value,
  data,
  action,
  busy,
  done,
}: {
  value?: Obligation;
  data: WorkflowView;
  action: Action;
  busy: boolean;
  done: () => void;
}) {
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    if (
      await action({
        action: "obligation",
        id: value?.id ?? crypto.randomUUID(),
        value: {
          label: values.get("label"),
          amount: Number(values.get("amount")),
          date: values.get("date"),
          cadence: values.get("cadence"),
          expenseId: values.get("expense") || undefined,
        },
      })
    )
      done();
  }
  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
    >
      <label className="text-sm">
        Payment name
        <input
          className={field}
          name="label"
          required
          maxLength={200}
          defaultValue={value?.label}
        />
      </label>
      <label className="text-sm">
        Amount
        <input
          className={field}
          name="amount"
          type="number"
          min="0.01"
          step="0.01"
          required
          defaultValue={value?.amount}
        />
      </label>
      <label className="text-sm">
        First due date
        <input
          className={field}
          name="date"
          type="date"
          required
          defaultValue={value?.date ?? data.today}
        />
      </label>
      <label className="text-sm">
        Frequency
        <select
          className={field}
          name="cadence"
          defaultValue={value?.cadence ?? "Once"}
        >
          <option>Once</option>
          <option>Weekly</option>
          <option>Monthly</option>
        </select>
      </label>
      <label className="text-sm">
        Linked expense
        <select
          className={field}
          name="expense"
          defaultValue={value?.expenseId ?? ""}
        >
          <option value="">None</option>
          {data.expenses.map((row) => (
            <option key={row.id} value={row.id}>
              {row.description}
            </option>
          ))}
        </select>
      </label>
      <div className="flex gap-2">
        <button
          data-workspace-button="primary"
          className={button}
          disabled={busy}
        >
          Save payment schedule
        </button>
        <button
          type="button"
          data-workspace-button="secondary"
          className={button}
          onClick={done}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function ScenarioForm({
  value,
  data,
  action,
  busy,
  done,
}: {
  value?: ScenarioData;
  data: WorkflowView;
  action: Action;
  busy: boolean;
  done: () => void;
}) {
  const [receipts, setReceipts] = useState(value?.receipts ?? []);
  const [spending, setSpending] = useState(value?.spending ?? []);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("name");
    if (
      await action({
        action: "scenario",
        id: value?.id ?? crypto.randomUUID(),
        value: { name, receipts, spending },
      })
    )
      done();
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-4 space-y-3">
      <label className="block text-sm">
        Scenario name
        <input
          className={field}
          name="name"
          required
          maxLength={200}
          defaultValue={value?.name}
        />
      </label>
      {receipts.map((row, i) => (
        <div key={i} className="grid items-end gap-2 sm:grid-cols-3">
          <label className="text-sm">
            Receipt
            <select
              className={field}
              required
              value={row.invoiceId}
              onChange={(event) =>
                setReceipts((old) =>
                  old.map((item, index) =>
                    index === i
                      ? { ...item, invoiceId: event.target.value }
                      : item,
                  ),
                )
              }
            >
              <option value="">Choose invoice</option>
              {data.invoices
                .filter((invoice) => invoice.currentOutstanding > 0)
                .map((invoice) => (
                  <option key={invoice.id} value={invoice.id}>
                    {invoice.shortId} · {invoice.client}
                  </option>
                ))}
            </select>
          </label>
          <label className="text-sm">
            Expected date
            <input
              className={field}
              type="date"
              required
              value={row.date}
              onChange={(event) =>
                setReceipts((old) =>
                  old.map((item, index) =>
                    index === i ? { ...item, date: event.target.value } : item,
                  ),
                )
              }
            />
          </label>
          <button
            type="button"
            className={button + " justify-self-start"}
            data-workspace-button="secondary"
            onClick={() =>
              setReceipts((old) => old.filter((_, index) => index !== i))
            }
          >
            Remove receipt change
          </button>
        </div>
      ))}
      {spending.map((row, i) => (
        <div key={i} className="grid items-end gap-2 sm:grid-cols-4">
          <label className="text-sm">
            Spending name
            <input
              className={field}
              required
              value={row.label}
              onChange={(event) =>
                setSpending((old) =>
                  old.map((item, index) =>
                    index === i ? { ...item, label: event.target.value } : item,
                  ),
                )
              }
            />
          </label>
          <label className="text-sm">
            Amount
            <input
              className={field}
              type="number"
              min="0.01"
              step="0.01"
              required
              value={row.amount || ""}
              onChange={(event) =>
                setSpending((old) =>
                  old.map((item, index) =>
                    index === i
                      ? { ...item, amount: Number(event.target.value) }
                      : item,
                  ),
                )
              }
            />
          </label>
          <label className="text-sm">
            Planned date
            <input
              className={field}
              type="date"
              required
              value={row.date}
              onChange={(event) =>
                setSpending((old) =>
                  old.map((item, index) =>
                    index === i ? { ...item, date: event.target.value } : item,
                  ),
                )
              }
            />
          </label>
          <button
            type="button"
            className={button + " justify-self-start"}
            data-workspace-button="secondary"
            onClick={() =>
              setSpending((old) => old.filter((_, index) => index !== i))
            }
          >
            Remove spending
          </button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={button}
          data-workspace-button="secondary"
          onClick={() =>
            setReceipts((old) => [...old, { invoiceId: "", date: data.today }])
          }
        >
          Change a receipt date
        </button>
        <button
          type="button"
          className={button}
          data-workspace-button="secondary"
          onClick={() =>
            setSpending((old) => [
              ...old,
              { label: "", amount: 0, date: data.today },
            ])
          }
        >
          Add planned spending
        </button>
        <button
          className={button}
          data-workspace-button="primary"
          disabled={busy}
        >
          Save scenario
        </button>
        <button
          type="button"
          className={button}
          data-workspace-button="secondary"
          onClick={done}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function CashPlanningPage({
  shell = "owner",
}: {
  shell?: "owner" | "finance";
}) {
  const { data, error, workspace, busy, action } = useWorkflows();
  const [scenarioId, select] = useState("");
  const [scenarioEdit, edit] = useState<string>();
  const [obligationEdit, editObligation] = useState<string>();
  const [coverage, setCoverage] = useState<string>();
  const [application, setApplication] = useState<string>();
  const [datingExpense, setDatingExpense] = useState<string>();
  const plan = data?.plan;
  const scenario = data?.scenarios.find(({ id }) => id === scenarioId);
  const owner = shell === "owner";
  const panelStyle = owner ? ownerPanel : panel;
  const addAccount =
    workspace +
    (owner
      ? "/owner/settings/bank-account"
      : "/finance/accounts/add");
  const scheduledLines = scenario?.forecast.lines ?? plan?.lines ?? [];
  const undated = scenario?.forecast.undated ?? plan?.undated ?? [];
  const excludedPayments = undated.filter(({ amount }) => amount < 0).length;
  const excludedReceipts = undated.filter(({ amount }) => amount > 0).length;
  const scheduleButton = data?.writeFinance && obligationEdit === undefined && (
    <button
      type="button"
      className={owner ? ownerPrimary : button}
      data-workspace-button={owner ? undefined : "primary"}
      onClick={() => editObligation("")}
    >
      {owner && <CalendarPlusIcon size={19} aria-hidden="true" />}
      {owner ? "Schedule Payment" : "Schedule payment"}
    </button>
  );
  function sourceLink(source: string, id: string) {
    const record = encodeURIComponent(id);
    if (source === "invoice")
      return workspace + "/" + shell + "/collections?invoice=" + record;
    if (source === "expense")
      return workspace + "/" + shell + "/expenses/" + record;
    if (source === "transaction")
      return workspace + "/" + shell + "/transactions/" + record;
    return source === "obligation" ? "#scheduled" : "#scenarios";
  }
  const content = (
    <>
      <header className={owner ? "flex items-center gap-4 sm:gap-5" : undefined}>
        {owner && <CashPlanIcon icon={CalendarBlankIcon} />}
        <div>
          <h1 className={owner ? "text-[26px] leading-8 font-bold tracking-[-0.025em]" : "text-2xl font-semibold"}>Cash Planning</h1>
          <p className={owner ? "mt-1 text-sm text-white/85" : "text-sm text-white/65"}>
            Daily cash forecast and saved scenarios.
          </p>
        </div>
      </header>
      {error && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
      {!data && !error && <p role="status">Loading cash plan…</p>}
      {data && !plan && (
        <p className="text-sm text-white/65">
          Finances and Invoices access is required to build a cash plan.
        </p>
      )}
      {data && plan && (
        <>
          <section className={panelStyle + " space-y-2"}>
            <div className={owner ? ownerPanelHeader + " items-center" : "space-y-2"}>
              <CashPlanHeading icon={owner ? WalletIcon : undefined} title={owner ? "Starting Cash" : "Starting cash"}>
                {plan.available === null && (
                  <p className={owner ? "mt-1 text-sm text-white/85" : "mt-2 text-sm text-amber-200"}>
                    {plan.accounts.length
                      ? "Confirm the effective date for " + plan.missing.join(", ") + "."
                      : "Add a cash or bank account with a dated opening balance."}
                  </p>
                )}
              </CashPlanHeading>
              {data.writeFinance && (
                <Link href={addAccount} className={owner ? ownerPrimary : button} data-workspace-button={owner ? undefined : "primary"}>
                  {owner && <PlusCircleIcon size={19} aria-hidden="true" />}
                  {owner ? "Add Account" : "Add account"}
                </Link>
              )}
            </div>
            {plan.accounts.map((account) => (
              <form
                key={account.id}
                className="flex flex-wrap items-end gap-3 border-t border-white/10 py-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void action({
                    action: "opening-date",
                    accountId: String(account.id),
                    date: new FormData(event.currentTarget).get("date"),
                  });
                }}
              >
                <p className="text-sm">
                  {account.name} · {rupees(account.balance)} ·{" "}
                  {account.openingBalanceDate
                    ? "Opening date " + account.openingBalanceDate
                    : "Effective date missing"}
                  {account.balanceUpdatedAt
                    ? " (balance updated " +
                      account.balanceUpdatedAt.slice(0, 10) +
                      ")"
                    : ""}
                </p>
                {data.writeFinance && !account.openingBalanceDate && (
                  <>
                    <label className="text-sm">
                      Balance effective date
                      <input
                        className={field}
                        name="date"
                        type="date"
                        max={data.today}
                        required
                        defaultValue={data.today}
                      />
                    </label>
                    <button
                      className={button}
                      data-workspace-button="secondary"
                      disabled={busy}
                    >
                      Confirm date
                    </button>
                  </>
                )}
              </form>
            ))}
          </section>
          <section className={panelStyle + (owner ? " space-y-[17px] pb-[17px]" : " space-y-3")}>
            <div className={owner ? ownerPanelHeader + " items-start" : "flex flex-wrap items-end justify-between gap-3"}>
              <CashPlanHeading icon={owner ? TrendUpIcon : undefined} title={owner ? "30-Day Forecast" : "30-day forecast"}>
                <p className={owner ? "mt-1.5 text-sm text-white/80" : "text-sm text-white/65"}>
                  {plan.from} to {plan.to} · Workspace local dates
                </p>
              </CashPlanHeading>
              <label className={owner ? "block w-full text-sm sm:w-[180px]" : "text-sm"}>
                Compare with
                <select
                  className={owner ? "mt-1 block h-[35px] w-full rounded-[10px] border border-white/[0.12] bg-[#101010] px-3 text-sm text-white scheme-dark focus:border-emerald-400 focus:outline-none" : field}
                  value={scenarioId}
                  onChange={(event) => {
                    select(event.target.value);
                    setApplication(undefined);
                  }}
                >
                  <option value="">Base only</option>
                  {data.scenarios.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className={owner ? "space-y-3 sm:ml-[75px]" : "space-y-3"}>
              {!owner && (excludedPayments > 0 || excludedReceipts > 0) && (
                <p role="status" className="rounded-md border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm font-semibold text-amber-200">
                  Incomplete — {[
                    excludedPayments > 0 && `${excludedPayments} ${excludedPayments === 1 ? "payment" : "payments"} excluded`,
                    excludedReceipts > 0 && `${excludedReceipts} ${excludedReceipts === 1 ? "receipt" : "receipts"} excluded`,
                  ].filter(Boolean).join(", ")}
                </p>
              )}
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <p>Base closing{owner ? ": " : " "}<strong>{rupees(plan.closing)}</strong></p>
                <p>Base lowest{owner ? ": " : " "}<strong>{rupees(plan.lowest)}</strong></p>
                {scenario && (
                  <>
                    <p>Scenario closing{owner ? ": " : " "}<strong>{rupees(scenario.forecast.closing)}</strong></p>
                    <p>Scenario lowest{owner ? ": " : " "}<strong>{rupees(scenario.forecast.lowest)}</strong></p>
                  </>
                )}
              </div>
              <p className={owner ? "text-sm text-white/80" : "text-sm text-white/65"}>
                Receipts use promised dates, then invoice due dates. Past-due
                items are expected today. Transfers stay within total cash.
                Amounts without a date are omitted.
              </p>
            </div>
            <ForecastDays plan={plan} comparison={scenario?.forecast} owner={owner} />
          </section>
          <div className={owner ? "grid gap-[18px] @min-[960px]:grid-cols-[minmax(0,6fr)_minmax(0,7fr)]" : "space-y-4"}>
            <section id="forecast-sources" className={panelStyle + (owner ? " min-h-[118px]" : "")}>
              <CashPlanHeading icon={owner ? StackIcon : undefined} title={(owner ? "Forecast Sources" : "Forecast sources") + (scenario ? " · " + scenario.name : "")}>
                {scheduledLines.length > 0 ? (
                  <ul className="mt-2 max-h-64 space-y-2 overflow-auto text-sm">
                    {scheduledLines.map((row) => (
                      <li key={row.source + row.id + row.date}>
                        <Link className="text-emerald-300 hover:underline" href={sourceLink(row.source, row.id)}>{row.label}</Link>
                        {" · "}{row.date} · {rupees(row.amount)} · {row.source}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={owner ? "mt-2 text-sm text-white/80" : "mt-2 text-sm text-white/65"}>
                    Nothing is scheduled in these 30 days.
                  </p>
                )}
                {owner && plan.undated.length > 0 && (
                  <p className="mt-2 text-sm text-amber-200">
                    Missing expected dates for {plan.undated.map(({ label }) => label).join(", ")}.
                  </p>
                )}
                {!owner && undated.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {undated.map((row) => (
                      <li key={row.source + ":" + row.id} className="flex flex-wrap items-center gap-2 text-sm text-amber-200">
                        <span>Missing expected date for {row.label}.</span>
                        {data.writeFinance && row.source === "expense" && row.amount < 0 && (
                          datingExpense === row.id ? (
                            <form className="flex flex-wrap items-center gap-2" onSubmit={async (event) => {
                              event.preventDefault();
                              const date = new FormData(event.currentTarget).get("date");
                              if (await action({
                                action: "obligation",
                                id: crypto.randomUUID(),
                                value: { label: row.label, amount: -row.amount, date, cadence: "Once", expenseId: row.id },
                              })) setDatingExpense(undefined);
                            }}>
                              <input className={field} type="date" name="date" aria-label={`Payment date for ${row.label}`} defaultValue={data.today} required autoFocus />
                              <button className={button} disabled={busy}>Save date</button>
                              <button className={button} type="button" disabled={busy} onClick={() => setDatingExpense(undefined)}>Cancel</button>
                            </form>
                          ) : (
                            <button className={button} type="button" disabled={busy} onClick={() => setDatingExpense(row.id)}>Set payment date</button>
                          )
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </CashPlanHeading>
            </section>
            <section className={panelStyle + (owner ? " min-h-[118px] scroll-mt-16" : "")} id="scheduled">
              <div className={owner ? ownerPanelHeader + " items-center" : undefined}>
                <CashPlanHeading icon={owner ? CalendarPlusIcon : undefined} title={owner ? "Scheduled and Recurring Payments" : "Scheduled and recurring payments"}>
                  {owner && !data.obligations.length && (
                    <p className="mt-2 text-sm text-white/80">No payment schedules have been added.</p>
                  )}
                </CashPlanHeading>
                {owner && scheduleButton}
              </div>
              <ul className={owner ? "mt-3 space-y-2 text-sm empty:hidden" : "my-3 space-y-2 text-sm"}>
                {data.obligations.map((row) => (
                  <li className="flex flex-wrap items-center gap-2" key={row.id}>
                    {row.label} · {rupees(row.amount)} · {row.date} ·{" "}
                    {row.cadence}
                    {row.paid?.length ? (
                      <span className="text-emerald-300">
                        {row.paid.length} matched
                      </span>
                    ) : null}
                    {data.writeFinance &&
                      !row.expenseId &&
                      !(row.cadence === "Once" && row.paid?.length) && (
                        <button
                          className={button}
                          data-workspace-button="secondary"
                          onClick={() =>
                            setCoverage(coverage === row.id ? undefined : row.id)
                          }
                        >
                          Match completed payment
                        </button>
                      )}
                    {coverage === row.id && (
                      <form
                        className="flex w-full flex-wrap items-end gap-2"
                        onSubmit={async (event) => {
                          event.preventDefault();
                          const values = new FormData(event.currentTarget);
                          if (
                            await action({
                              action: "cover-obligation",
                              id: row.id,
                              occurrence: values.get("date"),
                              transactionId: values.get("transaction"),
                            })
                          )
                            setCoverage(undefined);
                        }}
                      >
                        <label className="text-sm">
                          Scheduled date
                          <input
                            className={field}
                            name="date"
                            type="date"
                            required
                            min={row.date}
                            defaultValue={row.date}
                          />
                        </label>
                        <label className="text-sm">
                          Posted transaction
                          <select className={field} name="transaction" required>
                            <option value="">Choose a completed payment</option>
                            {data.paymentsOut
                              .filter((tx) => tx.amount === row.amount)
                              .map((tx) => (
                                <option key={tx.id} value={tx.id}>
                                  {tx.description} (
                                  {tx.date ?? "Date unavailable"})
                                </option>
                              ))}
                          </select>
                        </label>
                        <button
                          className={button}
                          data-workspace-button="primary"
                          disabled={busy}
                        >
                          Confirm match
                        </button>
                      </form>
                    )}
                    {data.writeFinance && (
                      <>
                        <button
                          className={button}
                          data-workspace-button="secondary"
                          onClick={() => editObligation(row.id)}
                        >
                          Edit
                        </button>
                        <button
                          className={button}
                          data-workspace-button="secondary"
                          disabled={busy}
                          onClick={() =>
                            void action({
                              action: "obligation",
                              id: row.id,
                              value: null,
                            })
                          }
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
              {!owner && !data.obligations.length && (
                <p className="mb-2 text-sm text-white/65">
                  No payment schedules have been added.
                </p>
              )}
              {!owner && scheduleButton}
              {data.writeFinance && obligationEdit !== undefined && (
                <ObligationForm
                  key={obligationEdit}
                  value={data.obligations.find(({ id }) => id === obligationEdit)}
                  data={data}
                  busy={busy}
                  action={action}
                  done={() => editObligation(undefined)}
                />
              )}
            </section>
          </div>
          <section className={panelStyle + (owner ? " min-h-[92px] scroll-mt-16" : "")} id="scenarios">
            <div className={owner ? ownerPanelHeader + " items-center" : undefined}>
              <CashPlanHeading icon={owner ? FolderSimpleIcon : undefined} title={owner ? "Saved Scenarios" : "Saved scenarios"}>
                <p className={owner ? "mt-1.5 text-sm text-white/80" : "mt-1 text-sm text-white/70"}>
                  Scenario changes take effect in the comparison. Apply a receipt
                  date explicitly to update the collection promise.
                </p>
              </CashPlanHeading>
              {data.writeFinance && scenarioEdit === undefined && (
                <div className={owner ? "flex flex-wrap gap-2" : "my-3 flex flex-wrap gap-2"}>
                  <button
                    type="button"
                    className={owner ? ownerPrimary : button}
                    data-workspace-button={owner ? undefined : "primary"}
                    onClick={() => edit("")}
                  >
                    {owner && <PlusCircleIcon size={19} aria-hidden="true" />}
                    {owner ? "New Scenario" : "New scenario"}
                  </button>
                  {scenario && (
                    <>
                      <button
                        className={button}
                        data-workspace-button="secondary"
                        onClick={() => edit(scenario.id)}
                      >
                        Edit selected
                      </button>
                      <button
                        className={button}
                        data-workspace-button="secondary"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            await action({
                              action: "scenario",
                              id: scenario.id,
                              value: null,
                            })
                          )
                            select("");
                        }}
                      >
                        Remove selected
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
            {data.writeFinance && scenarioEdit !== undefined && (
              <ScenarioForm
                key={scenarioEdit}
                value={data.scenarios.find(({ id }) => id === scenarioEdit)}
                data={data}
                busy={busy}
                action={action}
                done={() => edit(undefined)}
              />
            )}
            {data.writeFinance &&
              data.writeBilling &&
              scenario?.receipts.map((row) => (
                <div
                  className="mt-2 flex flex-wrap items-center gap-2 text-sm"
                  key={row.invoiceId}
                >
                  {row.invoiceId} · {row.date}
                  {application === row.invoiceId ? (
                    <>
                      <button
                        className={button}
                        data-workspace-button="primary"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            await action({
                              action: "apply-date",
                              id: scenario.id,
                              invoiceId: row.invoiceId,
                            })
                          )
                            setApplication(undefined);
                        }}
                      >
                        Confirm promise date
                      </button>
                      <button
                        className={button}
                        data-workspace-button="secondary"
                        onClick={() => setApplication(undefined)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      className={button}
                      data-workspace-button="secondary"
                      onClick={() => setApplication(row.invoiceId)}
                    >
                      Apply to collection
                    </button>
                  )}
                </div>
              ))}
          </section>
        </>
      )}
    </>
  );

  return owner ? (
    <OwnerWorkspacePage activePage="Cash Planning" title={null}>
      <div className="@container space-y-[18px] pb-7 text-white">{content}</div>
    </OwnerWorkspacePage>
  ) : (
    <main className="space-y-4 p-4 sm:p-6">{content}</main>
  );
}
