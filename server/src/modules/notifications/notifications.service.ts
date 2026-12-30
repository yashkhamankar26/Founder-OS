import type { RecordId } from "../../common/utils/record-validation.js";
import { hasRole, staff } from "../access/access.service.js";
import type { Member, Organization } from "../organizations/organization.model.js";

export function notifyNewExpenses(workspace: Organization, submitter: Member, previousIds: ReadonlySet<RecordId>) {
  const submitted = workspace.state.expenses?.value.filter((row) => !previousIds.has(row.id) && row.status === "Pending") ?? [];
  if (!submitted.length) return;
  const timestamp = Date.now();
  for (const receiver of workspace.members) {
    if (receiver.status !== "Active" || !hasRole(receiver.role, staff) || receiver.id === submitter.id) continue;
    const personal = receiver.personal ??= {};
    const previous = personal.notifications?.value ?? { items: [], preferences: [] };
    const incoming = submitted.map((row, index) => ({
      id: timestamp + index, title: "Expense submitted", detail: row.description, time: row.date, kind: "approval",
      read: false, expenseId: row.id,
    }));
    personal.notifications = { value: { ...previous, items: [...incoming, ...previous.items].slice(0, 1000) },
      version: (personal.notifications?.version ?? 0) + 1 };
  }
}
