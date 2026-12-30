import { createHash } from "node:crypto";
import { conflict, missing } from "../../common/errors/app-error.js";
import { todayInWorkspace, workspaceTimestamp } from "../../common/utils/workspace-date.js";
import type { Database } from "../../config/database.js";
import { invoicePosition } from "../workflows/financial-position.js";
import type { Expense } from "../expenses/expenses.validation.js";
import { describeExpenseReceipt } from "../expenses/expense-receipts.service.js";
import type { Member, Organization } from "../organizations/organization.model.js";

const feedLimit = 200;
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const detailDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

type Notification = {
  id: string;
  title: string;
  description: string;
  message?: string;
  occurredAt: string;
  kind: "approval" | "invoice" | "team" | "report" | "payment" | "system";
  actionNeeded: boolean;
  link?: string;
  fields?: { label: string; value: string }[];
  receipt?: { name: string; size: number };
  decision?: "Approved" | "Rejected";
};

function notificationId(kind: string, key: string | number, occurrence: string) {
  return createHash("sha256").update(JSON.stringify([kind, key, occurrence])).digest("base64url");
}

function text(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function expenseNotification(expense: Expense, member: Member) {
  if (expense.createdBy === member.userId) return undefined;
  const occurredAt = workspaceTimestamp(expense.submittedAt) ?? workspaceTimestamp(expense.date);
  if (!occurredAt) return undefined;
  const submitter = text(expense.submittedBy, "A team member");
  const date = workspaceTimestamp(expense.date);
  const receipt = describeExpenseReceipt(expense);
  const event: Notification = {
    id: notificationId("expense", expense.id, occurredAt),
    kind: "approval",
    title: "Expense Approval Request",
    description: `${submitter} submitted an expense of ${money.format(expense.amount)} for ${expense.description}.`,
    message: `${submitter} submitted an expense for your review.`,
    occurredAt,
    actionNeeded: expense.status === "Pending",
    decision: expense.status === "Pending" ? undefined : expense.status,
    link: `expenses/${encodeURIComponent(expense.id)}`,
    fields: [
      { label: "Employee", value: submitter },
      { label: "Expense Amount", value: money.format(expense.amount) },
      { label: "Category", value: expense.category },
      { label: "Expense Date", value: date ? detailDate.format(new Date(date)) : expense.date },
      { label: "Description", value: expense.description },
    ],
    receipt: receipt ? { name: receipt.name, size: receipt.size } : undefined,
  };
  return event;
}

export function ownerInbox(workspace: Organization, member: Member, now = new Date()) {
  const events: Notification[] = [];
  for (const expense of workspace.state.expenses?.value ?? []) {
    const event = expenseNotification(expense, member);
    if (event) events.push(event);
  }

  const cutoff = todayInWorkspace(now);
  const today = Date.parse(`${cutoff}T00:00:00+05:30`);
  for (const invoice of workspace.state.invoices?.value ?? []) {
    const position = invoicePosition(workspace.state, invoice, cutoff, cutoff);
    if (!position?.daysOverdue || !position.due) continue;
    const { daysOverdue: daysLate, outstanding } = position;
    const dueDay = Date.parse(position.due + "T00:00:00+05:30");
    const due = new Date(dueDay).toISOString();
    const days = daysLate === 1 ? "day" : "days";
    events.push({
      id: notificationId("overdue", invoice.id, due),
      kind: "invoice",
      title: "Invoice Overdue",
      description: `${invoice.id} (${money.format(outstanding)}) is ${daysLate} ${days} overdue.`,
      occurredAt: new Date(dueDay + 86400000).toISOString(),
      actionNeeded: true,
      link: `collections?invoice=${encodeURIComponent(invoice.id)}`,
      fields: [
        { label: "Client", value: invoice.client },
        { label: "Outstanding", value: money.format(outstanding) },
        { label: "Due date", value: detailDate.format(new Date(due)) },
      ],
    });
  }

  for (const follow of workspace.workflow?.followUps ?? []) {
    if (!follow.next || follow.next !== follow.notified || follow.next > cutoff) continue;
    const invoice = workspace.state.invoices?.value.find(({ id }) => String(id) === follow.invoiceId);
    if (!invoice || !invoicePosition(workspace.state, invoice, cutoff, cutoff)?.outstanding) continue;
    const id = notificationId("collection-follow-up", invoice.id, follow.next);
    const teammate = workspace.members.find(({ id, status }) => String(id) === follow.assignee && status === "Active");
    if (!teammate) continue;
    events.push({ id, title: "Collection follow-up due", description: teammate.name + " is assigned to " + invoice.client + ".",
      kind: "invoice", actionNeeded: true, occurredAt: new Date(follow.next + "T00:00:00+05:30").toISOString(),
      link: "collections?invoice=" + encodeURIComponent(invoice.id) });
  }

  for (const teammate of workspace.members) {
    const occurredAt = workspaceTimestamp(teammate.joinedDate);
    if (!occurredAt || teammate.id === member.id || teammate.status !== "Active") continue;
    events.push({
      id: notificationId("team", teammate.id, occurredAt),
      kind: "team",
      title: "New Team Member Joined",
      description: `${teammate.name} joined as ${text(teammate.title, teammate.role)}.`,
      occurredAt,
      actionNeeded: false,
      link: `team/${encodeURIComponent(teammate.id)}`,
    });
  }

  for (const transfer of workspace.state.scheduledTransfers?.value ?? []) {
    if (transfer.status !== "Scheduled") continue;
    const scheduledAt = workspaceTimestamp(transfer.date);
    if (!scheduledAt) continue;
    const daysUntil = Math.round((Date.parse(scheduledAt) - today) / 86400000);
    if (daysUntil < 0 || daysUntil > 2) continue;
    events.push({
      id: notificationId("transfer", transfer.id, scheduledAt),
      kind: "payment",
      title: "Upcoming Cash Transfer",
      description: `${money.format(transfer.amount)} is scheduled to transfer on ${detailDate.format(new Date(scheduledAt))}.`,
      occurredAt: new Date(Date.parse(scheduledAt) - 2 * 86400000).toISOString(),
      actionNeeded: false,
    });
  }

  for (const report of workspace.state.reports?.value ?? []) {
    const occurredAt = workspaceTimestamp(report.generatedOn);
    if (!occurredAt || (report.status !== "Ready" && report.status !== "Failed")) continue;
    const failed = report.status === "Failed";
    events.push({
      id: notificationId(report.status, report.id, occurredAt),
      kind: failed ? "system" : "report",
      title: failed ? "Report Generation Failed" : "Business Report Ready",
      description: failed ? `${report.name} could not be generated.` : `${report.name} is ready to download.`,
      occurredAt,
      actionNeeded: failed,
      link: "reports",
    });
  }

  events.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || a.id.localeCompare(b.id));
  const readIds = new Set(member.ownerNotificationReadIds);
  const items = events.slice(0, feedLimit).map((event) => ({ ...event, read: readIds.has(event.id) }));
  return { items, unreadCount: items.filter((event) => !event.read).length };
}

export function addReadNotifications(workspace: Organization, member: Member, ids?: string[]) {
  const readIds = new Set(member.ownerNotificationReadIds);
  const selected = ids && new Set(ids);
  const { items } = ownerInbox(workspace, member);
  const nowRead = items.filter(({ id }) => readIds.has(id) || !selected || selected.has(id)).map(({ id }) => id);
  if (nowRead.length === readIds.size && nowRead.every((id) => readIds.has(id))) return false;
  member.ownerNotificationReadIds = nowRead;
  return true;
}

export async function markOwnerNotificationsRead(db: Database, workspace: Organization, member: Member, ids?: string[]) {
  if (!addReadNotifications(workspace, member, ids)) return ownerInbox(workspace, member);
  const result = await db.workspaces.updateOne(
    { _id: workspace._id, version: workspace.version, "members.id": member.id },
    { $set: { "members.$.ownerNotificationReadIds": member.ownerNotificationReadIds }, $inc: { version: 1 } },
  );
  if (!result.modifiedCount) throw conflict("Notifications changed in another tab. Refresh and try again.");
  return ownerInbox(workspace, member);
}

export function notificationExpense(workspace: Organization, member: Member, id: string) {
  const expense = workspace.state.expenses?.value.find((row) => expenseNotification(row, member)?.id === id);
  if (!expense) throw missing();
  return expense;
}

