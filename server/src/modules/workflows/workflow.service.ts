import { createHmac } from "node:crypto";
import { z } from "zod";
import { bad, conflict, denied, missing } from "../../common/errors/app-error.js";
import { minor } from "../../common/utils/money.js";
import { todayInWorkspace } from "../../common/utils/workspace-date.js";
import type { Database } from "../../config/database.js";
import type { ServerConfig } from "../../config/env.js";
import type { SendMail } from "../../infrastructure/email/mailer.js";
import { allowsResource, memberRole } from "../access/access.service.js";
import type { Member, Organization } from "../organizations/organization.model.js";
import { updateState } from "../organizations/organization-state.service.js";
import { resources } from "../organizations/organization.validation.js";
import { cashFlow, expensePaidMinor, forecast, invoicePayments, invoicePosition, paidMinor, recordDay, recurringDate, shift } from "./financial-position.js";
import { addActivity, saveWorkflow, workflow } from "./workflow-state.js";
import type { reminderDraft, WorkflowAction } from "./workflow.validation.js";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
function recipient(workspace: Organization, invoice: { id: string | number; client: string; customerId?: unknown }) {
  const candidates = workspace.state.customers?.value ?? [];
  const customer = invoice.customerId != null ? candidates.find(({ id }) => String(id) === String(invoice.customerId))
    : candidates.filter(({ company }) => company === invoice.client).length === 1 ? candidates.find(({ company }) => company === invoice.client) : undefined;
  const address = z.email().safeParse(customer?.email || workspace.state.invoiceDetails?.value[invoice.id]?.email);
  return address.success ? address.data : null;
}
const invoiceAccess = (workspace: Organization, member: Member, mode: "read" | "write") =>
  allowsResource(workspace, member, "invoices", resources.invoices, mode);
const financeAccess = (workspace: Organization, member: Member, mode: "read" | "write") =>
  allowsResource(workspace, member, "accounts", resources.accounts, mode);
const remaining = (invoice: NonNullable<Organization["state"]["invoices"]>["value"][number]) => minor(invoice.amount) - paidMinor(invoice);

export function workflowView(workspace: Organization, member: Member, config: ServerConfig, cutoff: string, days: number) {
  const today = todayInWorkspace();
  const owner = memberRole(member.role) === "owner";
  const billing = invoiceAccess(workspace, member, "read");
  const finances = financeAccess(workspace, member, "read");
  const writeBilling = invoiceAccess(workspace, member, "write");
  const writeFinance = financeAccess(workspace, member, "write");
  const state = workflow(workspace);
  const invoices = billing ? (workspace.state.invoices?.value ?? []).flatMap((invoice) => {
    const position = invoicePosition(workspace.state, invoice, cutoff, today);
    if (!position) return [];
    const id = String(invoice.id);
    const follow = state.followUps.find((row) => row.invoiceId === id);
    const outstanding = Math.max(0, remaining(invoice)) / 100;
    const address = writeBilling ? recipient(workspace, invoice) : null;
    return [{ id, shortId: id.length <= 16 ? id : id.slice(0, 8) + "…" + id.slice(-5), client: invoice.client, amount: invoice.amount,
      ...position, currentOutstanding: outstanding, follow,
      email: address,
      template: address && outstanding ? {
        subject: "Payment reminder for invoice " + id,
        body: `Hello ${invoice.client},\n\nOur records show ${money.format(outstanding)} outstanding for invoice ${id}${position.due ? ", due " + position.due : ""}. Please let us know when we can expect payment.\n\nThank you,\n${workspace.name}`,
      } : null,
      followUpTemplate: address && outstanding ? {
        subject: "Following up on invoice " + id,
        body: "Hello " + invoice.client + ",\n\nCould you confirm the expected payment date for invoice " + id +
          "? Our records show " + money.format(outstanding) + " outstanding.\n\nThank you,\n" + workspace.name,
      } : null,
      payments: invoicePayments(workspace.state, id)
        .map((tx) => ({ id: tx.id, date: tx.date, amount: (tx.kind === "Income" ? 1 : -1) * Number(tx.allocatedAmount ?? Math.abs(tx.amount)), reference: tx.reference })),
      history: state.activity.filter((row) => row.invoiceId === id).slice(0, 100),
      reminders: writeBilling ? state.reminders.filter((row) => row.invoiceId === id).map((row) =>
        row.status === "Sending" && Date.now() - Date.parse(row.date) > 120_000 ? { ...row, status: "Needs review" } : row) : [],
    }];
  }) : [];
  const expenseAccess = allowsResource(workspace, member, "expenses", resources.expenses, "read");
  const forecastSource = expenseAccess ? workspace : { ...workspace, state: { ...workspace.state, expenses: undefined } };
  const plan = finances && billing ? forecast(forecastSource, today) : null;
  const canReviewExpenses = allowsResource(workspace, member, "expenses", resources.expenses, "write");
  const transactions = workspace.state.transactions?.value ?? [];
  const expenseActions = expenseAccess ? (workspace.state.expenses?.value ?? []).flatMap((row) => {
    const id = String(row.id);
    const limit = state.approvalLimit;
    const approval = row.status === "Pending" && canReviewExpenses && row.createdBy !== member.userId &&
      (owner || limit == null || minor(row.amount) <= minor(limit));
    const outstanding = minor(row.amount) - expensePaidMinor(row, transactions);
    const payment = row.status === "Approved" && row.reimbursable && outstanding > 0;
    if (!approval && !payment) return [];
    return [{ id, label: row.description, amount: approval ? row.amount : outstanding / 100, date: recordDay(approval ? row.submittedAt ?? row.date : row.dueDate),
      person: approval ? member.name : null, kind: approval ? "approval" as const : "payment" as const }];
  }) : [];
  const unmatchedEntries = allowsResource(workspace, member, "reconciliation", resources.reconciliation, "read")
    ? (workspace.state.reconciliation?.value.entries ?? []).filter((row) => row.status !== "Matched")
      .map((row) => ({ id: String(row.id), reference: row.reference, label: row.description, amount: row.amount, date: recordDay(row.date) }))
    : [];
  const memberName = (id: unknown) => workspace.members.find((row) => String(row.id) === String(id))?.name ?? "Unknown member";
  const financeActivity = finances ? [
    ...state.activity.flatMap((row) => {
      if (!row.approvalLimit) return [];
      const limitLabel = (value: number | null) => value === null ? "No limit" : money.format(value);
      return [{ id: row.id, at: row.at, actor: row.actor, kind: "Approval limit changed", record: "Workspace approval limit",
        detail: limitLabel(row.approvalLimit.before) + " → " + limitLabel(row.approvalLimit.after) }];
    }),
    ...(expenseAccess ? (workspace.state.expenses?.value ?? []).flatMap((row) => (row.reviews ?? []).map((review) => ({
      id: `expense:${row.id}:${review.at}`, at: review.at, actor: memberName(review.memberId), kind: "Expense review",
      record: String(row.id), detail: review.status + " · " + money.format(review.amount),
    }))) : []),
    ...(allowsResource(workspace, member, "transactions", resources.transactions, "read")
      ? transactions.flatMap((row) => {
        if (!String(row.id).startsWith("EXPPAY-") && !row.paymentCorrection) return [];
        return [{ id: "payment:" + row.id, at: row.date, actor: memberName(row.postedByMemberId),
          kind: row.paymentCorrection ? "Payment correction" : "Expense payment", record: String(row.id),
          detail: money.format(Math.abs(row.amount)) }];
      }) : []),
    ...(allowsResource(workspace, member, "reconciliation", resources.reconciliation, "read")
      ? (workspace.state.reconciliation?.value.history ?? []).flatMap((row, index) => {
        const at = recordDay(row.date);
        if (!at || typeof row.bankEntry !== "string" || typeof row.amount !== "number" || !Number.isFinite(row.amount)) return [];
        return [{ id: "bank:" + index, at, actor: typeof row.reconciledBy === "string" ? row.reconciledBy : "Unknown member",
          kind: "Reconciliation", record: row.bankEntry, detail: money.format(row.amount) }];
      }) : []),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200) : [];
  const from = shift(today, 1 - days);
  const previous = finances ? cashFlow(workspace.state, shift(from, -days), shift(from, -1)) : null;
  return {
    today, cutoff, from, owner, writeBilling, writeFinance, mail: config.MAIL_MODE === "smtp" ? "SMTP configured" : "Email delivery unavailable (file mode)",
    invoices, plan, previous, expenseActions, unmatchedEntries, financeActivity,
    writeExpensePayments: writeFinance && canReviewExpenses && allowsResource(workspace, member, "transactions", resources.transactions, "write"),
    cash: finances ? cashFlow(workspace.state, from, today) : null,
    scenarios: plan ? state.scenarios.map((row) => ({ ...row, forecast: forecast(forecastSource, today, row) })) : [],
    obligations: plan ? state.obligations.filter((row) => expenseAccess || !row.expenseId) : [],
    accounts: finances ? (workspace.state.accounts?.value.accounts ?? []).map(({ id, name, kind, status, balance, openingBalanceDate }) => ({ id: String(id), name, kind, status, balance, openingBalanceDate })) : [],
    matches: writeBilling && writeFinance ? (workspace.state.transactions?.value ?? []).filter((tx) => tx.status === "Completed" && tx.kind === "Income" && !tx.linkedRecord)
      .flatMap(({ id, description, amount, date, accountId }) => { const day = recordDay(date); return day ? [{ id: String(id), description, amount, date: day, accountId }] : []; }) : [],
    paymentsOut: writeFinance ? (workspace.state.transactions?.value ?? [])
      .filter((tx) => tx.status === "Completed" && tx.kind === "Expense" && tx.paymentCorrection !== true && tx.linkedRecord == null)
      .map(({ id, description, amount, date }) => ({ id: String(id), description, amount: Math.abs(amount), date: recordDay(date) })) : [],
    bankEntries: writeBilling && writeFinance ? (workspace.state.reconciliation?.value.entries ?? [])
      .filter((row) => row.status === "Unmatched" && row.amount > 0 && recordDay(row.date))
      .map((row) => ({ id: String(row.id), description: row.description, amount: row.amount, date: recordDay(row.date), accountId: String(row.accountId) })) : [],
    members: billing ? workspace.members.filter((teammate) => teammate.status === "Active" && invoiceAccess(workspace, teammate, "read")).map(({ id, name }) => ({ id: String(id), name })) : [],
    expenses: finances && expenseAccess ? (workspace.state.expenses?.value ?? []).filter(({ status }) => status === "Approved").map(({ id, description }) => ({ id: String(id), description })) : [],
    setup: owner ? {
      confirmations: state.setup, preferences: Boolean(workspace.state.settings?.value),
      accounts: Boolean(plan?.accounts.length && !plan.missing.length), customers: Boolean(workspace.state.customers?.value.length),
      invoices: Boolean(workspace.state.invoices?.value.length), recurring: state.obligations.some((row) => row.cadence !== "Once"),
    } : null,
    approvalLimit: owner ? state.approvalLimit ?? null : null,
    activity: owner ? [
      ...state.activity,
      ...(workspace.state.transactions?.value ?? []).flatMap((tx) => {
        const date = recordDay(tx.date);
        return tx.status === "Completed" && date ? [{ id: "tx-" + tx.id, at: date, actor: "", text: tx.description, transactionId: String(tx.id) }] : [];
      }),
      ...(workspace.state.expenses?.value ?? []).flatMap((expense) => (expense.reviews ?? []).map((review) =>
        ({ id: "expense-" + expense.id + "-" + review.at, at: review.at, actor: "", text: review.status + " expense: " + expense.description, expenseId: String(expense.id) }))),
    ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20) : [],
  };
}

async function recordPayment(db: Database, config: ServerConfig, mail: SendMail, workspace: Organization, member: Member, input: Extract<WorkflowAction, { action: "payment" }>) {
  if (!invoiceAccess(workspace, member, "write") || !financeAccess(workspace, member, "write")) throw denied();
  const state = workflow(workspace);
  const signature = JSON.stringify([input.invoiceId, input.amount, input.date, input.accountId, input.matchId, input.bankEntryId, input.withholding, input.reference, input.method, input.note]);
  const duplicate = state.payments.find(({ id }) => id === input.id);
  if (duplicate) {
    if (duplicate.invoiceId !== input.invoiceId || minor(duplicate.amount) !== minor(input.amount) || duplicate.date !== input.date || duplicate.matchId !== input.matchId || (duplicate.signature && duplicate.signature !== signature)) throw conflict("This payment reference is already in use.");
    return;
  }
  const invoices = workspace.state.invoices;
  const invoice = invoices?.value.find(({ id }) => String(id) === input.invoiceId);
  if (!invoices || !invoice || invoice.status === "Draft") throw missing();
  const today = todayInWorkspace();
  const issued = recordDay(invoice.issueDate);
  const delta = minor(input.amount);
  const withholding = minor(input.withholding ?? 0);
  const paid = paidMinor(invoice) + delta + withholding;
  if (input.date > today || (issued && input.date < issued)) throw bad("Payment date must be between issue date and today.");
  if (paid < 0 || paid > minor(invoice.amount)) throw bad("The payment or correction is outside the invoice balance.");
  if (delta < 0 && (!input.note || withholding || input.matchId || input.bankEntryId)) throw bad("Corrections require a reason and a cash account.");
  if (delta < 0 && minor(invoicePosition(workspace.state, invoice, input.date, today)?.paid ?? 0) + delta < 0) {
    throw bad("The correction exceeds what had been paid on that date.");
  }
  const transactionState = workspace.state.transactions;
  const transactions = transactionState?.value ?? [];
  const match = input.matchId ? transactions.find(({ id }) => String(id) === input.matchId) : undefined;
  const existingReference = input.reference?.trim().toLowerCase();
  if (!input.matchId && existingReference && transactions.some((tx) => tx.status === "Completed" && tx.accountId === input.accountId &&
    String(tx.reference ?? "").trim().toLowerCase() === existingReference)) throw conflict("A posted transaction already uses this reference. Match the existing payment.");
  if (input.matchId && (!match || match.status !== "Completed" || match.kind !== "Income" || match.linkedRecord ||
    minor(Math.abs(match.amount)) !== delta || recordDay(match.date) !== input.date)) throw conflict("Choose an unallocated receipt with the same amount and date.");
  const reconciliation = workspace.state.reconciliation;
  const bank = input.bankEntryId ? reconciliation?.value.entries.find(({ id }) => String(id) === input.bankEntryId) : undefined;
  if (input.bankEntryId && (!bank || bank.status !== "Unmatched" || minor(bank.amount) !== delta || recordDay(bank.date) !== input.date)) {
    throw conflict("Choose an unmatched bank deposit with the same amount and date.");
  }
  const accountId = bank ? String(bank.accountId) : input.accountId;
  if (bank && match && match.accountId !== accountId) throw conflict("The deposit and posted receipt belong to different accounts.");
  if (bank && !match && transactions.some((tx) => tx.status === "Completed" && tx.kind === "Income" &&
    tx.accountId === accountId && minor(Math.abs(tx.amount)) === delta && recordDay(tx.date) === input.date)) {
    throw conflict("A posted receipt may already cover this deposit. Select that receipt to match without posting cash twice.");
  }
  const account = workspace.state.accounts?.value.accounts.find((row) => String(row.id) === accountId && row.status === "Active");
  if (!match && !account) throw bad("Choose an active cash account.");
  if (bank && !match && account?.openingBalanceDate && input.date < account.openingBalanceDate) {
    throw conflict("This deposit predates the opening balance. Match a posted receipt or keep it as statement history.");
  }
  if (match?.accountId && input.accountId && match.accountId !== input.accountId) throw conflict("The receipt belongs to a different account.");
  const id = "PAY-" + input.id;
  if (!match && transactions.some((tx) => String(tx.id) === id)) throw conflict("This payment reference is already in use.");
  const next = match ? transactions.map((tx) => tx === match ? { ...tx, linkedRecord: invoice.id, allocatedAmount: (delta + withholding) / 100, ...(bank ? { reconciliationStatus: "Matched" } : {}) } : tx)
    : [{ id, date: input.date, description: (delta < 0 ? "Payment correction for " : "Payment received for ") + invoice.id,
      category: "Client Revenue", method: input.method ?? "Bank", amount: Math.abs(delta) / 100, allocatedAmount: (Math.abs(delta) + withholding) / 100,
      status: "Completed", kind: delta > 0 ? "Income" : "Expense", linkedRecord: invoice.id,
      accountId: String(account!.id), account: account!.name, note: input.note, reference: input.reference || (typeof bank?.reference === "string" && bank.reference) || id,
      paymentCorrection: delta < 0, reconciliationStatus: bank ? "Matched" : "Unmatched" }, ...transactions];
  const balance = (minor(invoice.amount) - paid) / 100;
  const due = recordDay(invoice.dueDate);
  const status = !balance ? "Paid" : due && due < today ? "Overdue" : "Pending";
  const follow = state.followUps.find(({ invoiceId }) => invoiceId === input.invoiceId);
  if (!balance && follow) { follow.next = null; follow.promise = null; }
  const originalDetails = workspace.state.invoiceDetails;
  const currentDetail = originalDetails?.value[invoice.id];
  const historicPaid = invoice.historicalPaidDate ?? recordDay(currentDetail?.paidDate);
  state.payments.push({ id: input.id, invoiceId: input.invoiceId, amount: input.amount, date: input.date, signature, ...(input.matchId ? { matchId: input.matchId } : {}), ...(bank ? { bankEntryId: String(bank.id) } : {}) });
  addActivity(state, member, (delta < 0 ? "Corrected payment by " : match ? "Matched payment of " : "Recorded payment of ") + money.format(Math.abs(delta) / 100) + (input.note ? " · " + input.note : ""), input.invoiceId);
  await updateState(db, config, mail, workspace, member, [
    { resource: "invoices", version: invoices.version, value: invoices.value.map((row) => row === invoice ? { ...row, ...(historicPaid ? { historicalPaidDate: historicPaid } : {}), paidAmount: paid / 100, balance, status } : row) },
    { resource: "transactions", version: transactionState?.version ?? 0, value: next },
    ...(currentDetail && originalDetails ? [{ resource: "invoiceDetails" as const, version: originalDetails.version, value: {
      ...originalDetails.value, [invoice.id]: { ...currentDetail, paid: paid / 100, status, paidDate: input.date,
        paymentMethod: input.method ?? (match?.method || "Bank") },
    } }] : []),
    ...(bank && reconciliation ? [{ resource: "reconciliation" as const, version: reconciliation.version, value: {
      ...reconciliation.value,
      entries: reconciliation.value.entries.map((entry) => entry === bank ? { ...entry, status: "Matched", ledgerRef: String(match?.id ?? id), ledgerDescription: invoice.client } : entry),
      history: [{ date: input.date, bankEntry: bank.reference, matchedRecord: invoice.id, amount: input.amount, status: "Matched", reconciledBy: member.name }, ...reconciliation.value.history],
    } }] : []),
  ], undefined, true);
}

export function reviewReminder(config: ServerConfig, workspace: Organization, member: Member, draft: z.output<typeof reminderDraft>) {
  if (!invoiceAccess(workspace, member, "write")) throw denied();
  const invoice = workspace.state.invoices?.value.find(({ id }) => String(id) === draft.invoiceId);
  if (!invoice || invoice.status === "Draft" || remaining(invoice) <= 0) throw conflict("This invoice has no payable balance.");
  const to = recipient(workspace, invoice);
  if (!to) throw bad("Add a valid customer billing email.");
  const reviewToken = createHmac("sha256", config.OTP_SECRET).update(JSON.stringify([
    "collection-reminder-v1", workspace._id, member.id, draft.invoiceId, remaining(invoice), invoice.dueDate, to, draft.subject, draft.body,
  ])).digest("base64url");
  return { to, reviewToken, subject: draft.subject, body: draft.body };
}

async function sendReminder(db: Database, config: ServerConfig, mail: SendMail, workspace: Organization, member: Member, input: Extract<WorkflowAction, { action: "reminder" | "retry-reminder" }>) {
  if (!invoiceAccess(workspace, member, "write")) throw denied();
  if (config.MAIL_MODE !== "smtp") throw conflict("Configure SMTP to send customer reminders.");
  const state = workflow(workspace);
  let message = state.reminders.find(({ id }) => id === input.id);
  if (message && input.action === "reminder") {
    if (message.invoiceId !== input.invoiceId || message.subject !== input.subject || message.body !== input.body) throw conflict("This reminder reference is already in use.");
    return;
  }
  if (input.action === "retry-reminder" && (!message || message.status !== "Failed")) throw conflict("Only confirmed failed deliveries can be retried.");
  const invoiceId = input.action === "reminder" ? input.invoiceId : message!.invoiceId;
  const invoice = workspace.state.invoices?.value.find(({ id }) => String(id) === invoiceId);
  if (!invoice || invoice.status === "Draft" || remaining(invoice) <= 0) throw conflict("This invoice has no payable balance.");
  const to = recipient(workspace, invoice);
  if (!to) throw bad("Add a valid customer billing email.");
  if (message && message.to !== to) throw conflict("The billing email changed. Review and compose a new reminder.");
  if (!message && input.action === "reminder") {
    const review = reviewReminder(config, workspace, member, input);
    if (input.reviewToken !== review.reviewToken) throw conflict("Review this reminder again before sending. Invoice or customer details may have changed.");
    if (state.reminders.some((row) => row.invoiceId === invoiceId && row.to === to && row.subject === input.subject && row.body === input.body && ["Sending", "Needs review", "Failed"].includes(row.status))) throw conflict("This reminder already has a delivery record.");
    message = { id: input.id, invoiceId, subject: input.subject, body: input.body, to, status: "Sending", date: new Date().toISOString() };
    state.reminders.unshift(message);
  }
  if (!message) throw missing();
  message.status = "Sending";
  message.date = new Date().toISOString();
  addActivity(state, member, "Reviewed payment reminder for " + to, invoiceId);
  await saveWorkflow(db, workspace);
  let status: typeof message.status | "Sent" | "Failed" | "Needs review";
  try {
    await mail(to, message.subject, message.body);
    status = "Sent";
  } catch (error) {
    status = error instanceof Error && "deliveryUncertain" in error && error.deliveryUncertain ? "Needs review" : "Failed";
  }
  await db.workspaces.updateOne({ _id: workspace._id, "workflow.reminders": { $elemMatch: { id: input.id, status: "Sending" } } },
    { $set: { "workflow.reminders.$.status": status }, $inc: { version: 1 } });
}

export async function applyWorkflow(db: Database, config: ServerConfig, mail: SendMail, workspace: Organization, member: Member, input: WorkflowAction) {
  if (input.action === "payment") return recordPayment(db, config, mail, workspace, member, input);
  if (input.action === "expense-payment") {
    if (!financeAccess(workspace, member, "write") ||
      !allowsResource(workspace, member, "expenses", resources.expenses, "write") ||
      !allowsResource(workspace, member, "transactions", resources.transactions, "write")) throw denied();
    const ledger = workspace.state.transactions;
    const rows = ledger?.value ?? [];
    const id = "EXPPAY-" + input.id;
    const amount = minor(input.amount);
    const existing = rows.find((row) => row.id === id);
    if (existing) {
      if (String(existing.linkedRecord) !== input.expenseId || minor(existing.amount) !== amount ||
        existing.accountId !== input.accountId || existing.date !== input.date || existing.reference !== input.reference) {
        throw conflict("This expense payment ID is already in use.");
      }
      return;
    }
    const expense = workspace.state.expenses?.value.find((row) => String(row.id) === input.expenseId);
    if (!expense || expense.status !== "Approved" || !expense.reimbursable) throw bad("Choose an approved reimbursable expense.");
    if (amount > minor(expense.amount) - expensePaidMinor(expense, rows)) throw bad("This payment exceeds the outstanding expense balance.");
    const account = workspace.state.accounts?.value.accounts.find((row) => String(row.id) === input.accountId && row.status === "Active");
    if (!account) throw bad("Choose an active cash account.");
    if (input.date > todayInWorkspace() || (account.openingBalanceDate && input.date < account.openingBalanceDate)) {
      throw bad("Choose a payment date between the account opening date and today.");
    }
    if (rows.some((row) => row.status === "Completed" && row.accountId === input.accountId &&
      String(row.reference ?? "").trim().toLowerCase() === input.reference.toLowerCase())) throw conflict("A posted transaction already uses this reference.");
    const transaction = {
      id, date: input.date, description: expense.description, category: expense.category, method: expense.method,
      amount: amount / 100, kind: "Expense", status: "Completed", linkedRecord: expense.id, accountId: input.accountId,
      account: account.name, reference: input.reference,
    };
    addActivity(workflow(workspace), member, "Recorded expense payment of " + money.format(amount / 100) + " for " + expense.id);
    await updateState(db, config, mail, workspace, member,
      [{ resource: "transactions", version: ledger?.version ?? 0, value: [transaction, ...rows] }], undefined, true);
    return;
  }
  if (input.action === "reminder" || input.action === "retry-reminder") return sendReminder(db, config, mail, workspace, member, input);
  const state = workflow(workspace);
  switch (input.action) {
    case "setup":
    case "approval-limit":
      if (memberRole(member.role) !== "owner") throw denied();
      if (input.action === "setup") state.setup[input.step] = input.confirmed;
      else {
        const before = state.approvalLimit ?? null;
        state.approvalLimit = input.amount;
        if (before !== input.amount) {
          addActivity(state, member, "Updated the expense approval limit.");
          state.activity[0].approvalLimit = { before, after: input.amount };
        }
      }
      break;
    case "opening-date": {
      if (!financeAccess(workspace, member, "write")) throw denied();
      const ledger = workspace.state.accounts;
      const account = ledger?.value.accounts.find(({ id }) => String(id) === input.accountId);
      if (!account || !ledger) throw missing();
      if (input.date > todayInWorkspace()) throw bad("Opening balance date must be today or earlier.");
      account.openingBalanceDate = input.date;
      ledger.version++;
      break;
    }
    case "obligation":
    case "scenario": {
      if (!financeAccess(workspace, member, "write") || !invoiceAccess(workspace, member, "read")) throw denied();
      if (input.action === "obligation") {
        const expenseId = input.value?.expenseId;
        if (expenseId && !allowsResource(workspace, member, "expenses", resources.expenses, "read")) throw denied();
        if (expenseId && !workspace.state.expenses?.value.some((row) => String(row.id) === expenseId && row.status === "Approved")) throw bad("Choose an approved workspace expense.");
        if (expenseId && state.obligations.some((row) => row.expenseId === expenseId && row.id !== input.id)) throw conflict("This expense already has a scheduled payment.");
        const current = state.obligations.find(({ id }) => id === input.id);
        if (current?.expenseId && !allowsResource(workspace, member, "expenses", resources.expenses, "read")) throw denied();
        state.obligations = state.obligations.filter(({ id }) => id !== input.id);
        if (input.value) state.obligations.push({ ...input.value, id: input.id, ...(current?.paid ? { paid: current.paid } : {}) });
      } else {
        for (const entry of input.value?.receipts ?? []) {
          if (!workspace.state.invoices?.value.some((row) => String(row.id) === entry.invoiceId && row.status !== "Draft" && remaining(row) > 0)) throw bad("Choose an outstanding workspace invoice.");
        }
        state.scenarios = state.scenarios.filter(({ id }) => id !== input.id);
        if (input.value) state.scenarios.push({ ...input.value, id: input.id });
      }
      break;
    }
    case "cover-obligation": {
      if (!financeAccess(workspace, member, "write") || !invoiceAccess(workspace, member, "read")) throw denied();
      const schedule = state.obligations.find(({ id }) => id === input.id);
      const tx = workspace.state.transactions?.value.find(({ id }) => String(id) === input.transactionId);
      if (!schedule || !tx) throw missing();
      if (schedule.expenseId) throw bad("Pay the linked expense to update the schedule.");
      if (schedule.paid?.some((row) => row.date === input.occurrence && row.transactionId === input.transactionId)) return;
      if (schedule.paid?.some((row) => row.date === input.occurrence) ||
        state.obligations.some((row) => row.paid?.some(({ transactionId }) => transactionId === input.transactionId))) {
        throw conflict("This occurrence or payment is already matched.");
      }
      if (!recurringDate(schedule.date, input.occurrence, schedule.cadence) || tx.kind !== "Expense" || tx.status !== "Completed" ||
        tx.linkedRecord != null || tx.paymentCorrection === true || minor(Math.abs(tx.amount)) !== minor(schedule.amount)) {
        throw bad("Choose a scheduled date and a completed, unallocated payment of the same amount.");
      }
      (schedule.paid ??= []).push({ date: input.occurrence, transactionId: input.transactionId });
      break;
    }
    case "apply-date": {
      if (!financeAccess(workspace, member, "write") || !invoiceAccess(workspace, member, "write")) throw denied();
      const date = state.scenarios.find(({ id }) => id === input.id)?.receipts.find((row) => row.invoiceId === input.invoiceId)?.date;
      const invoice = workspace.state.invoices?.value.find(({ id }) => String(id) === input.invoiceId);
      if (!date || !invoice || invoice.status === "Draft" || remaining(invoice) <= 0) throw missing();
      const current = state.followUps.find(({ invoiceId }) => invoiceId === input.invoiceId);
      if (current) current.promise = date;
      else state.followUps.push({ invoiceId: input.invoiceId, assignee: null, next: null, promise: date });
      addActivity(state, member, "Applied scenario receipt date " + date, input.invoiceId);
      break;
    }
    case "follow-up": {
      if (!invoiceAccess(workspace, member, "write")) throw denied();
      const invoice = workspace.state.invoices?.value.find(({ id }) => String(id) === input.invoiceId);
      if (!invoice || invoice.status === "Draft" || remaining(invoice) <= 0) throw conflict("This invoice has no payable balance.");
      if (input.next && !input.assignee) throw bad("Assign a team member before scheduling a follow-up.");
      if (input.assignee && !workspace.members.some((teammate) => String(teammate.id) === input.assignee &&
        teammate.status === "Active" && invoiceAccess(workspace, teammate, "read"))) throw bad("Choose an active team member with invoice access.");
      const previous = state.followUps.find(({ invoiceId }) => invoiceId === input.invoiceId);
      const last = input.contact ? new Date().toISOString() : previous?.last;
      state.followUps = state.followUps.filter(({ invoiceId }) => invoiceId !== input.invoiceId);
      state.followUps.push({ invoiceId: input.invoiceId, assignee: input.assignee, next: input.next, promise: input.promise,
        ...(last ? { last } : {}), ...(previous?.next === input.next && previous.notified ? { notified: previous.notified } : {}) });
      addActivity(state, member, input.contact || "Updated collection assignment and dates.", input.invoiceId);
      break;
    }
  }
  if (input.action !== "follow-up" && input.action !== "apply-date" && input.action !== "approval-limit") addActivity(state, member, {
    setup: "Updated setup progress.", "cover-obligation": "Matched a scheduled payment to a completed transaction.", obligation: "Updated a scheduled payment.", scenario: "Updated a cash scenario.",
    "opening-date": "Updated an opening balance effective date.",
  }[input.action]);
  await saveWorkflow(db, workspace);
}

export async function runFollowUps(db: Database, now: Date) {
  const date = todayInWorkspace(now);
  const cursor = db.workspaces.find({ "workflow.followUps.next": { $type: "string", $lte: date } });
  for await (const workspace of cursor) {
    const state = workflow(workspace);
    const eligible = state.followUps.filter((row) => row.next && row.next <= date && row.next !== row.notified);
    if (!eligible.length) continue;
    let changed = false;
    const assigned = new Set<Member>();
    for (const row of eligible) {
      const invoice = workspace.state.invoices?.value.find(({ id }) => String(id) === row.invoiceId);
      const teammate = workspace.members.find((member) => String(member.id) === row.assignee && member.status === "Active" && invoiceAccess(workspace, member, "read"));
      if (!invoice || remaining(invoice) <= 0 || invoice.status === "Draft") { row.next = null; changed = true; continue; }
      if (!teammate) continue;
      row.notified = row.next!;
      if (["finance", "admin", "finance_viewer"].some((role) => role === memberRole(teammate.role))) {
        const personal = teammate.personal ??= {};
        const previous = personal.notifications?.value ?? { items: [], preferences: [] };
        const id = "collection-" + row.invoiceId + "-" + row.next;
        const item = { id, title: "Collection follow-up due", detail: invoice.client, time: date, kind: "invoice", read: false, invoiceId: row.invoiceId };
        personal.notifications = { value: { ...previous, items: [item, ...previous.items.filter((notification) => notification.id !== id)].slice(0, 1000) },
          version: (personal.notifications?.version ?? 0) + 1 };
        assigned.add(teammate);
      }
      changed = true;
      state.activity.unshift({ id: "follow-up-" + row.invoiceId + "-" + row.next, at: now.toISOString(), actor: "Founder OS", text: "Follow-up due for " + teammate.name, invoiceId: row.invoiceId });
    }
    if (changed) await db.workspaces.updateOne({ _id: workspace._id, version: workspace.version },
      { $set: { workflow: state, ...(assigned.size ? { members: workspace.members } : {}) }, $inc: { version: 1 } });
  }
}
