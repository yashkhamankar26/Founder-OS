import { isDeepStrictEqual } from "node:util";
import { BSON } from "mongodb";
import type { z } from "zod";
import { bad, conflict, denied, HttpError } from "../../common/errors/app-error.js";
import { parse } from "../../common/middleware/validate-request.js";
import type { Database } from "../../config/database.js";
import type { ServerConfig } from "../../config/env.js";
import type { SendMail } from "../../infrastructure/email/mailer.js";
import { allowsResource, customRole, memberRole, reservedRoleNames, roleCatalog } from "../access/access.service.js";
import { checkRoleDefinitions } from "../access/roles.validation.js";
import { checkAccountUpdate } from "../accounts/accounts.service.js";
import { emptyLedger } from "../accounts/accounts.validation.js";
import { dateNewCustomers } from "../customers/customers.service.js";
import { scopedExpenses, updateExpenses } from "../expenses/expenses.service.js";
import type { ExpenseReceiptRef } from "../expenses/expense-receipts.service.js";
import { emailInvitation, memberLabel, updateTeam } from "../memberships/memberships.service.js";
import { notifyNewExpenses } from "../notifications/notifications.service.js";
import { minor } from "../../common/utils/money.js";
import { checkInvoicePayments } from "../payments/payments.service.js";
import { canUseReport } from "../reports/reports.service.js";
import { attributePostedTransactions, postTransactions } from "../transactions/transactions.service.js";
import type { Member, Organization } from "./organization.model.js";
import { publicWorkspace } from "./organization.service.js";
import { cleanJson, resources, type ResourceKey, type ResourceValue, type Versioned, type patchInput } from "./organization.validation.js";
import { weeklyBriefing } from "./weekly-briefing.service.js";
import { enqueueAutomationChanges } from "../workflows/automation.service.js";

type Change = z.output<typeof patchInput>["changes"][number];
type ValidatedChange = { [Key in ResourceKey]: { resource: Key; value: ResourceValue<Key> } }[ResourceKey];

export function viewResource(workspace: Organization, member: Member, key: ResourceKey) {
  if (key === "team") return { value: workspace.members.map((teammate) => memberLabel(workspace, teammate)), version: workspace.teamVersion };
  if (key === "expenses") {
    const entry = workspace.state.expenses;
    return { value: scopedExpenses(entry?.value ?? [], member, memberRole(member.role)), version: entry?.version ?? 0 };
  }
  if (key === "reports" && customRole(workspace, member.role)) {
    const entry = workspace.state.reports;
    return { value: (entry?.value ?? []).filter((report) => canUseReport(workspace, member, report, "read")), version: entry?.version ?? 0 };
  }
  const definition = resources[key];
  const entry = (definition.personal ? member.personal : workspace.state)?.[key];
  return { value: entry?.value ?? definition.empty, version: entry?.version ?? 0 };
}

export function readState(workspace: Organization, member: Member) {
  const keys = Object.keys(resources) as ResourceKey[];
  return Object.fromEntries(keys.filter((key) => allowsResource(workspace, member, key, resources[key], "read")).map((key) => [key, viewResource(workspace, member, key)]));
}

export function workspaceSnapshot(workspace: Organization, member: Member) {
  const settings = workspace.state.settings;
  const summary = publicWorkspace(workspace, member);
  return {
    workspace: {
      ...summary,
      logoVersion: settings?.value?.logo ? settings.version : null,
    },
    state: readState(workspace, member),
    ...(allowsResource(workspace, member, "team", resources.team, "read") ? { roleCatalog: roleCatalog(workspace, member) } : {}),
    ...(summary.role === "owner" ? { weeklyBriefing: weeklyBriefing(workspace.state) } : {}),
  };
}

export function describeAccess(workspace: Organization, member: Member) {
  const role = memberRole(member.role);
  return {
    ...publicWorkspace(workspace, member),
    expenseScope: !allowsResource(workspace, member, "expenses", resources.expenses, "read") ? "none" : role === "employee" ? "own" : "workspace",
    resources: Object.fromEntries(Object.entries(resources).map(([key, definition]) => [key, {
      read: allowsResource(workspace, member, key as ResourceKey, definition, "read"),
      write: allowsResource(workspace, member, key as ResourceKey, definition, "write"),
    }])),
  };
}

export async function updateState(db: Database, config: ServerConfig, sendMail: SendMail, workspace: Organization, member: Member, changes: Change[], newExpenseReceipt?: { expenseId: string; receipt: ExpenseReceiptRef }, managedPayment = false) {
  const system = memberRole(member.role);
  const custom = customRole(workspace, member.role);
  if (!system && !custom) throw denied();
  const changedKeys = new Set(changes.map((change) => change.resource));
  if (changedKeys.size !== changes.length) throw bad("Each resource can be changed once per request.");
  let invitations: Member[] = [];
  const oldTransactions = workspace.state.transactions?.value ?? [];
  const oldAccounts = workspace.state.accounts?.value ?? emptyLedger;
  const oldRoles = workspace.state.roles?.value ?? [];
  const oldExpenseIds = new Set((workspace.state.expenses?.value ?? []).map((row) => row.id));

  const roleChange = changes.find(({ resource }) => resource === "roles");
  const previousWorkspace = roleChange ? { ...workspace, state: { ...workspace.state } } : workspace;
  const orderedChanges = roleChange ? [roleChange, ...changes.filter((change) => change !== roleChange)] : changes;
  for (const change of orderedChanges) {
    const definition = resources[change.resource];
    if (!allowsResource(workspace, member, change.resource, definition, "write")) throw denied();
    const target: Partial<Record<ResourceKey, Versioned<ResourceValue<ResourceKey>>>> = definition.personal ? (member.personal ??= {}) : workspace.state;
    const version = change.resource === "team" ? workspace.teamVersion : (target[change.resource]?.version ?? 0);
    if (version !== change.version) throw conflict("This page changed in another tab. Reload the latest data and retry.");

    // The lookup validates the payload against the schema for this exact resource key.
    const parsed = { resource: change.resource, value: parse(definition.schema, change.value) } as ValidatedChange;
    cleanJson(parsed.value);
    switch (parsed.resource) {
      case "accounts":
        checkAccountUpdate(oldAccounts, parsed.value);
        break;
      case "customers":
        parsed.value = dateNewCustomers(parsed.value, workspace.state.customers?.value ?? []);
        break;
      case "invoices":
        checkInvoicePayments(parsed.value);
        if (!managedPayment) {
          for (const payment of workspace.workflow?.payments ?? []) {
            const old = workspace.state.invoices?.value.find((row) => String(row.id) === payment.invoiceId);
            const next = parsed.value.find((row) => String(row.id) === payment.invoiceId);
            if (!old || !next || next.paidAmount !== old.paidAmount || next.status === "Draft") throw conflict("Use Collections to correct a recorded payment.");
          }
        }
        for (const follow of workspace.workflow?.followUps ?? []) {
          const invoice = parsed.value.find(({ id }) => String(id) === follow.invoiceId);
          if (!invoice || invoice.status === "Draft" || invoice.status === "Paid" || minor(invoice.amount) <= minor(invoice.paidAmount ?? 0)) {
            follow.next = null;
            follow.promise = null;
          }
        }
        break;
      case "transactions":
        for (const row of parsed.value) {
          if (!String(row.id).startsWith("EXPPAY-")) continue;
          const old = oldTransactions.find(({ id }) => id === row.id);
          if ((!old && !managedPayment) || (old && (
            old.amount !== row.amount || old.date !== row.date || old.reference !== row.reference ||
            old.kind !== row.kind || old.status !== row.status || old.accountId !== row.accountId ||
            old.linkedRecord !== row.linkedRecord || old.paymentCorrection !== row.paymentCorrection
          ))) throw conflict("Recorded expense payments cannot be edited through Transactions.");
        }
        if (oldTransactions.some((old) => String(old.id).startsWith("EXPPAY-") && !parsed.value.some(({ id }) => id === old.id))) {
          throw conflict("Recorded expense payments cannot be deleted through Transactions.");
        }
        if (!managedPayment) {
          const payments = workspace.workflow?.payments ?? [];
          const managed = new Set(payments.map((row) => row.matchId ?? "PAY-" + row.id));
          const managedInvoices = new Set(payments.map((row) => row.invoiceId));
          for (const row of parsed.value) {
            if (!managedInvoices.has(String(row.linkedRecord)) || managed.has(String(row.id))) continue;
            const old = oldTransactions.find(({ id }) => id === row.id);
            if (!old || old.linkedRecord !== row.linkedRecord || old.amount !== row.amount || old.date !== row.date ||
              old.status !== row.status || old.kind !== row.kind) throw conflict("Use Collections to record a payment for this invoice.");
          }
          for (const old of oldTransactions) {
            if (!managed.has(String(old.id))) continue;
            const next = parsed.value.find(({ id }) => id === old.id);
            if (!next || next.linkedRecord !== old.linkedRecord || next.date !== old.date || next.amount !== old.amount ||
              next.kind !== old.kind || next.status !== old.status || next.allocatedAmount !== old.allocatedAmount ||
              next.paymentCorrection !== old.paymentCorrection) throw conflict("Use Collections to correct a recorded payment.");
          }
        }
        attributePostedTransactions(parsed.value, oldTransactions, member.id);
        break;
      case "reports": {
        const existing = workspace.state.reports?.value ?? [];
        const byId = new Map(existing.map((row) => [row.id, row]));
        for (const row of parsed.value) {
          const previous = byId.get(row.id);
          if (custom) {
            if (previous && !canUseReport(workspace, member, previous, "read")) throw denied();
            if (previous && isDeepStrictEqual(previous, row)) continue;
            if ((previous && previous.requestedBy !== member.id) || !canUseReport(workspace, member, row, "write")) throw denied();
          }
          if (row.from && row.to && row.from > row.to) throw bad("Choose a valid report date range.");
          if (row.scheduleState === "Active" && (!row.schedule || !row.nextRunAt)) throw bad("Choose a report schedule and its next run.");
          row.requestedBy = previous?.requestedBy ?? member.id;
        }
        if (custom) {
          const ids = new Set(parsed.value.map((row) => row.id));
          const hidden = existing.filter((row) => !canUseReport(workspace, member, row, "read"));
          if (existing.some((row) => !ids.has(row.id) && row.requestedBy !== member.id && canUseReport(workspace, member, row, "read"))) throw denied();
          parsed.value = [...hidden, ...parsed.value];
        }
        break;
      }
      case "team": {
        const updated = updateTeam(parsed.value, workspace, member, previousWorkspace);
        workspace.members = updated.rows;
        workspace.teamVersion += 1;
        invitations = updated.invites;
        continue;
      }
      case "expenses":
        if (workspace.automation?.rules.some((rule) => rule.template === "expense" && rule.enabled)) {
          for (const row of parsed.value) {
            const old = workspace.state.expenses?.value.find((entry) => String(entry.id) === String(row.id));
            if (old?.status !== "Approved" || row.status !== "Approved") continue;
            if (row.amount !== old.amount || row.category !== old.category || row.date !== old.date ||
                row.reimbursable !== old.reimbursable || row.method !== old.method ||
                row.vendor !== old.vendor || row.receiptName !== old.receiptName || row.receiptDataUrl ||
                (newExpenseReceipt && String(newExpenseReceipt.expenseId) === String(row.id))) {
              row.status = "Pending";
            }
          }
        }
        for (const old of workspace.state.expenses?.value ?? []) {
          if (system === "employee" && old.createdBy !== member.userId) continue;
          const paid = oldTransactions.filter((row) => String(row.id).startsWith("EXPPAY-") && String(row.linkedRecord) === String(old.id));
          if (!paid.length) continue;
          const next = parsed.value.find(({ id }) => id === old.id);
          if (!next || next.status !== "Approved" || !next.reimbursable || next.amount !== old.amount || next.recordReimbursement) {
            throw conflict("An expense with a recorded payment must keep its approved amount and status.");
          }
        }
        const limit = workspace.workflow?.approvalLimit;
        if (system !== "owner" && limit != null && parsed.value.some((row) => row.status === "Approved" &&
          minor(row.amount) > minor(limit) && !workspace.state.expenses?.value.some((old) =>
            old.id === row.id && old.status === "Approved" && minor(old.amount) === minor(row.amount)))) throw denied();
        parsed.value = updateExpenses(parsed.value, workspace.state.expenses?.value ?? [], member, system ?? "finance");
        if (newExpenseReceipt) {
          const expense = parsed.value.find((row) => row.id === newExpenseReceipt.expenseId);
          if (expense) {
            expense.receiptId = newExpenseReceipt.receipt.id;
            expense.receiptName = newExpenseReceipt.receipt.name;
            expense.receiptSize = newExpenseReceipt.receipt.size;
          }
        }
        break;
      case "settings":
        workspace.name = parsed.value.company;
        break;
      case "roles":
        checkRoleDefinitions(parsed.value, reservedRoleNames);
        break;
    }
    target[parsed.resource] = { value: parsed.value, version: version + 1 };
  }

  if (roleChange) {
    const remaining = new Set(workspace.state.roles?.value.map(({ id }) => id));
    const removed = new Set(oldRoles.map(({ id }) => id).filter((id) => !remaining.has(id)));
    if (workspace.members.some(({ role }) => removed.has(role))) throw conflict("Reassign members and pending invitations before removing their role.");
    if (!changedKeys.has("team")) workspace.teamVersion++;
  }

  if (changedKeys.has("transactions") && workspace.state.transactions) {
    const accountState = workspace.state.accounts;
    const accounts = accountState?.value ?? emptyLedger;
    const posted = postTransactions(accounts, workspace.state.transactions.value, oldTransactions, member.name);
    if (posted !== accounts) workspace.state.accounts = { version: (accountState?.version ?? 0) + 1, value: posted };
  }
  if (changedKeys.has("expenses")) notifyNewExpenses(workspace, member, oldExpenseIds);
  enqueueAutomationChanges(workspace, changedKeys);

  if (BSON.calculateObjectSize(workspace) > 12 * 1024 * 1024) throw new HttpError(413, "WORKSPACE_LIMIT", "This workspace reached its storage limit.");
  const updated = await db.workspaces.replaceOne({ _id: workspace._id, version: workspace.version }, { ...workspace, version: workspace.version + 1 });
  if (!updated.modifiedCount) throw conflict("This workspace changed in another tab. Reload the latest data and retry.");
  const delivery = await Promise.allSettled(invitations.map((entry) => emailInvitation(config, sendMail, workspace, entry)));
  return { ...workspaceSnapshot(workspace, member),
    warning: delivery.some((result) => result.status === "rejected") ? "Invitation saved. Use Resend if the email was not delivered." : undefined };
}
