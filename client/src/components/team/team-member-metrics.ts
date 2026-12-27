import type { StoredExpense } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import type { StoredInvoice } from "@/app/(workspace)/[orgSlug]/owner/invoices/invoice-store";
import type { TeamMember } from "@/app/(workspace)/[orgSlug]/owner/team-store";
import type { StoredTransaction } from "@/app/(workspace)/[orgSlug]/owner/transactions/transaction-store";
import { calendarDate, monthIndex, recentMonths } from "@/lib/reporting-dates";

const normalize = (value: string) => value.trim().toLowerCase();
const activityDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

export function getTeamMemberMetrics(
  member: TeamMember,
  team: readonly TeamMember[],
  expenses: readonly StoredExpense[],
  invoices: readonly StoredInvoice[],
  transactions: readonly StoredTransaction[],
  today: string,
) {
  const monthData = recentMonths(today);
  const firstMonth = monthData[0].month;
  const months = monthData.map(({ label }) => ({
    label,
    reviewed: new Map<string, { timestamp: number; approvedAmount: number }>(),
    paidInvoices: new Set<string>(),
    collected: 0,
  }));
  const activity: { id: string; text: string; timestamp: number }[] = [];
  const memberId = String(member.id);
  const name = normalize(member.name);
  const hasUniqueName = team.filter((person) => normalize(person.name) === name).length === 1;
  const ownsRecord = (id: string | number | undefined, by?: string) => id !== undefined
    ? String(id) === memberId
    : typeof by === "string" && (
      (hasUniqueName && normalize(by) === name) ||
      (member.role === "Owner" && normalize(by) === "workspace owner")
    );
  function monthFor(when: string | undefined) {
    const date = calendarDate(when);
    return date && date <= today ? months[monthIndex(date) - firstMonth] : undefined;
  }
  function addActivity(id: string, text: string, when: string | undefined) {
    const date = calendarDate(when);
    if (when && date && date <= today) activity.push({ id, text, timestamp: Date.parse(when) });
  }

  addActivity("joined", "Joined the workspace", member.joinedDate);
  addActivity("invited", "Invited to the workspace", member.invitedAt);
  member.activities?.forEach((entry, index) => {
    if (entry && typeof entry.text === "string") addActivity(`member-${index}`, entry.text, entry.when);
  });

  for (const expense of expenses) {
    let legacyReview: NonNullable<StoredExpense["approvalTrail"]>[number] | undefined;
    if (!expense.reviews && expense.status !== "Pending" && Array.isArray(expense.approvalTrail)) {
      const decision = expense.status.toLowerCase();
      legacyReview = expense.approvalTrail.find((entry) => {
        if (typeof entry?.event !== "string") return false;
        const event = normalize(entry.event);
        return event.startsWith(decision) || (decision === "rejected" && event === "returned for revision");
      });
    }
    const records = expense.reviews ?? (legacyReview && expense.status !== "Pending" && ownsRecord(undefined, legacyReview.by)
      ? [{ memberId, status: expense.status, amount: expense.amount, at: legacyReview.at }]
      : []);
    records.forEach((review, index) => {
      if (!ownsRecord(review.memberId)) return;
      addActivity(`expense-${expense.id}-${index}`, `${review.status} expense ${expense.id}`, review.at);
      const month = monthFor(review.at);
      if (!month) return;
      const timestamp = Date.parse(review.at);
      const id = String(expense.id);
      const previous = month.reviewed.get(id);
      if (!previous || timestamp >= previous.timestamp) {
        month.reviewed.set(id, { timestamp, approvedAmount: review.status === "Approved" ? review.amount : 0 });
      }
    });
  }

  const invoiceIds = new Set(invoices.filter((invoice) => invoice.status !== "Draft").map((invoice) => String(invoice.id)));
  for (const payment of transactions) {
    if (payment.kind !== "Income" || payment.status !== "Completed" || payment.amount <= 0 ||
        !payment.linkedRecord || !invoiceIds.has(payment.linkedRecord) ||
        !ownsRecord(payment.postedByMemberId, payment.verifiedBy)) continue;
    addActivity(`payment-${payment.id}`, `Recorded a payment for invoice ${payment.linkedRecord}`, payment.verifiedAt || payment.date);
    const month = monthFor(payment.date);
    if (!month) continue;
    month.paidInvoices.add(payment.linkedRecord);
    month.collected += payment.amount;
  }

  const current = months[months.length - 1];
  return {
    expensesReviewed: current.reviewed.size,
    approvedAmount: [...current.reviewed.values()].reduce((sum, review) => sum + review.approvedAmount, 0),
    invoicesPaid: current.paidInvoices.size,
    collected: current.collected,
    expensePoints: months.map(({ label, reviewed }) => ({ label, value: reviewed.size })),
    invoicePoints: months.map(({ label, paidInvoices }) => ({ label, value: paidInvoices.size })),
    activity: activity.sort((a, b) => b.timestamp - a.timestamp).slice(0, 6)
      .map(({ id, text, timestamp }) => ({ id, text, when: activityDate.format(timestamp) })),
  };
}
