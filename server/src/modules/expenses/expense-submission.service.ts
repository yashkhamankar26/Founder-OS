import { randomUUID } from "node:crypto";
import { bad, conflict, HttpError, missing } from "../../common/errors/app-error.ts";
import { todayInWorkspace } from "../../common/utils/workspace-date.ts";
import type { Database } from "../../config/database.ts";
import type { ServerConfig } from "../../config/env.ts";
import type { SendMail } from "../../infrastructure/email/mailer.ts";
import type { Member, Organization } from "../organizations/organization.model.ts";
import { updateState } from "../organizations/organization-state.service.ts";
import { expenseReceiptRef, storeExpenseReceipt, type ExpenseReceiptRef } from "./expense-receipts.service.ts";
import type { ExpenseDraftFields, ExpenseDraftInput, ExpenseSubmissionInput } from "./expense-submission.validation.ts";
import { scopedExpenses } from "./expenses.service.ts";

export type ExpenseDraft = {
  fields: ExpenseDraftFields;
  revision: string;
  resubmitId?: string;
  receipt?: ExpenseReceiptRef;
};

function currentDraft(member: Member, revision: string | null) {
  if ((member.expenseDraft?.revision ?? null) !== revision) {
    throw conflict("The saved draft changed in another tab. Reload the form before continuing.");
  }
  return member.expenseDraft;
}

function originalExpense(workspace: Organization, member: Member, id: string | undefined) {
  if (!id) return undefined;
  const original = workspace.state.expenses?.value.find((expense) =>
    String(expense.id) === id && expense.createdBy === member.userId && expense.status === "Rejected",
  );
  if (!original) throw missing();
  return original;
}

async function resolveReceipt(db: Database, workspace: Organization, member: Member, input: ExpenseDraftInput) {
  const original = originalExpense(workspace, member, input.resubmitId);
  if (!input.receipt) return {};
  if (input.receipt.kind === "draft") {
    if (!member.expenseDraft?.receipt || (member.expenseDraft.resubmitId ?? undefined) !== input.resubmitId) {
      throw bad("This draft no longer has the selected attachment.");
    }
    return { receipt: member.expenseDraft.receipt };
  }
  if (input.receipt.kind === "previous") {
    const ref = original && expenseReceiptRef(original);
    if (ref) return { receipt: ref };
    if (!original || typeof original.receiptDataUrl !== "string") throw missing();
    const receipt = await storeExpenseReceipt(db, workspace._id, String(original.receiptName ?? "Expense receipt"), original.receiptDataUrl, true);
    return { receipt, uploaded: receipt };
  }
  const receipt = await storeExpenseReceipt(db, workspace._id, input.receipt.name, input.receipt.data);
  return { receipt, uploaded: receipt };
}

async function discardFile(db: Database, workspace: Organization, receipt: ExpenseReceiptRef | undefined) {
  if (!receipt) return;
  if (workspace.state.expenses?.value.some((expense) => expense.receiptId === receipt.id)) return;
  if (workspace.members.some((member) => member.expenseDraft?.receipt?.id === receipt.id)) return;
  await db.expenseReceipts.deleteOne({ _id: receipt.id, workspaceId: workspace._id }).catch(() => undefined);
}

function validateDraftDate(date: string) {
  if (date && date > todayInWorkspace()) throw bad("Choose an expense date that is today or earlier.");
}

export function viewExpenseDraft(workspace: Organization, member: Member) {
  const defaults = ["Travel", "Cloud & Hosting", "Software", "Office Supplies", "Meals", "Operations", "Marketing", "Payroll", "Other"];
  const categories = workspace.state.categories?.value.categories ?? [];
  return {
    draft: member.expenseDraft ?? null,
    categories: [...new Set([...defaults, ...categories.filter((entry) => entry.type === "Expense" && entry.status !== "Inactive").map((entry) => entry.name)])],
    projects: [...new Set((workspace.state.expenses?.value ?? [])
      .filter((expense) => expense.createdBy === member.userId)
      .flatMap((expense) => typeof expense.project === "string" && expense.project ? [expense.project] : []))].sort(),
  };
}

export async function saveExpenseDraft(db: Database, workspace: Organization, member: Member, input: ExpenseDraftInput, revision: string = randomUUID()) {
  const old = currentDraft(member, input.revision);
  validateDraftDate(input.fields.date);
  const { receipt, uploaded } = await resolveReceipt(db, workspace, member, input);
  const draft: ExpenseDraft = {
    fields: input.fields,
    revision,
    ...(input.resubmitId ? { resubmitId: input.resubmitId } : {}),
    ...(receipt ? { receipt } : {}),
  };
  const updated = await db.workspaces.updateOne(
    { _id: workspace._id, version: workspace.version, "members.id": member.id },
    { $set: { "members.$.expenseDraft": draft, ...(workspace.aiAudit ? { aiAudit: workspace.aiAudit } : {}) }, $inc: { version: 1 } },
  );
  if (!updated.modifiedCount) {
    await discardFile(db, workspace, uploaded);
    throw conflict("Your draft changed while saving. Reload the form and try again.");
  }
  member.expenseDraft = draft;
  await discardFile(db, workspace, old?.receipt);
  return draft;
}

export async function submitEmployeeExpense(db: Database, config: ServerConfig, sendMail: SendMail, workspace: Organization, member: Member, input: ExpenseSubmissionInput) {
  const id = `EXP-${input.submissionId.toUpperCase()}`;
  const expenses = workspace.state.expenses;
  const existing = expenses?.value.find((expense) => expense.id === id);
  if (existing?.createdBy === member.userId) return { id };
  if (existing) throw conflict("This expense reference already exists. Reload the form and retry.");

  const draft = currentDraft(member, input.revision);
  validateDraftDate(input.fields.date);
  const { receipt, uploaded } = await resolveReceipt(db, workspace, member, input);
  const original = originalExpense(workspace, member, input.resubmitId);
  const { title, date, category, amount, method, project, notes } = input.fields;
  const expense = {
    id, description: title, date, category, amount: Number(amount), method, project, notes,
    status: "Pending" as const, recurring: false, reimbursable: true,
    ...(original ? { resubmittedFrom: original.id, vendor: original.vendor } : {}),
  };
  const submittedDraft = (draft?.resubmitId ?? undefined) === input.resubmitId ? draft : undefined;
  if (submittedDraft) delete member.expenseDraft;
  try {
    await updateState(db, config, sendMail, workspace, member, [{
      resource: "expenses",
      version: expenses?.version ?? 0,
      value: [expense, ...scopedExpenses(expenses?.value ?? [], member, "employee")],
    }], receipt ? { expenseId: id, receipt } : undefined);
  } catch (error) {
    if (uploaded && error instanceof HttpError && error.status < 500) {
      // This write was rejected before the attachment could become visible.
      await db.expenseReceipts.deleteOne({ _id: uploaded.id, workspaceId: workspace._id }).catch(() => undefined);
    }
    throw error;
  }

  await discardFile(db, workspace, submittedDraft?.receipt);
  return { id };
}
