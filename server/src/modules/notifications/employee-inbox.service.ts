import type { Member, Organization } from "../organizations/organization.model.ts";
import { settledExpensePayment } from "../workflows/financial-position.ts";

export function employeeInbox(workspace: Organization, member: Member) {
  const read = new Set(member.employeeNotificationReadIds);
  const events = (workspace.state.expenses?.value ?? [])
    .filter((expense) => expense.createdBy === member.userId)
    .flatMap((expense) => {
      const event = (kind: "Pending" | "Approved" | "Rejected" | "Reimbursed", at: string, amount: number) => {
        const id = [expense.id, kind, at].join(":");
        return { id, expenseId: String(expense.id), kind, at, amount, read: read.has(id) };
      };
      const decision = expense.reviews?.at(-1);
      const reimbursement = settledExpensePayment(expense, workspace.state.transactions?.value ?? []);
      return [
        ...(expense.status === "Pending" ? [event("Pending", expense.submittedAt ?? expense.date, expense.amount)] : []),
        ...(decision && decision.status === expense.status
          ? [event(expense.status, decision.at, decision.amount)] : []),
        ...(reimbursement ? [event("Reimbursed", reimbursement.paidAt, reimbursement.amount)] : []),
      ];
    });
  return events.filter(({ at }) => Number.isFinite(Date.parse(at)))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 100);
}
