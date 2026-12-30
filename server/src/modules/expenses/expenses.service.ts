import { isDeepStrictEqual } from "node:util";
import { bad, denied } from "../../common/errors/app-error.js";
import type { Role } from "../access/access.service.js";
import type { Member } from "../organizations/organization.model.js";
import type { Expense } from "./expenses.validation.js";

export function scopedExpenses(rows: Expense[], member: Member, role: Role | undefined) {
  const visible = role === "employee" ? rows.filter((row) => row.createdBy === member.userId) : rows;
  return visible.map(({ createdBy: _createdBy, reviews, ...row }) => {
    if (role !== "employee") return reviews ? { ...row, reviews } : row;
    const review = reviews?.at(-1);
    return review && review.status === row.status ? { ...row, reviewedAt: review.at } : row;
  });
}

export function updateExpenses(rows: Expense[], prior: Expense[], member: Member, role: Role) {
  const previous = new Map(prior.map((row) => [String(row.id), row]));
  const now = new Date().toISOString();
  for (const row of rows) {
    const old = previous.get(String(row.id));
    if (row.status === "Approved" && ((!old && role !== "owner") ||
      (old && old.status !== "Approved" && old.createdBy === member.userId))) throw denied();
    if (row.recordReimbursement && role !== "owner" && role !== "finance") throw denied();
    if (role === "employee" && (row.status !== "Pending" || (old && (old.createdBy !== member.userId || old.status !== "Pending")))) {
      // Preserve unchanged decisions when an employee submits another expense.
      if (!old || old.createdBy !== member.userId || !isDeepStrictEqual(scopedExpenses([old], member, role)[0], row)) throw denied();
    }
    delete row.receiptId;
    delete row.receiptSize;
    if (old?.receiptId && row.receiptName && !row.receiptDataUrl) {
      row.receiptId = old.receiptId;
      row.receiptSize = old.receiptSize;
      row.receiptName = old.receiptName;
    }
    row.createdBy = old?.createdBy ?? member.userId;
    delete row.reviewedAt;
    delete row.submittedAt;
    if (old?.submittedAt) row.submittedAt = old.submittedAt;
    if (!old) {
      row.submittedBy = member.name;
      row.submittedAt = now;
    }
    delete row.reimbursement;
    if (old?.reimbursement) {
      if (row.status !== "Approved" || !row.reimbursable || row.amount !== old.amount) {
        throw bad("This expense has a recorded reimbursement. Its approved amount and status cannot be changed.");
      }
      row.reimbursement = old.reimbursement;
    }
    if (row.recordReimbursement && !row.reimbursement) {
      if (old?.status !== "Approved" || row.status !== "Approved" || !row.reimbursable || row.amount !== old.amount || row.amount <= 0) {
        throw bad("Approve the reimbursable expense at its final amount before recording payment.");
      }
      row.reimbursement = { amount: row.amount, paidAt: now };
    }
    delete row.recordReimbursement;
    delete row.reviews;
    if (old?.reviews) row.reviews = old.reviews;
    if (!old) row.reviews = [];
    if (role !== "employee" && row.status !== "Pending" && old?.status !== row.status) {
      row.reviews = [
        ...(row.reviews ?? []),
        { memberId: member.id, status: row.status, amount: row.amount, at: now },
      ];
    }
  }
  if (role !== "employee") return rows;
  const keys = new Set(rows.map((row) => String(row.id)));
  for (const old of prior) {
    if (old.createdBy === member.userId && old.status !== "Pending" && !keys.has(String(old.id))) throw denied();
  }
  return [...prior.filter((row) => row.createdBy !== member.userId), ...rows];
}
