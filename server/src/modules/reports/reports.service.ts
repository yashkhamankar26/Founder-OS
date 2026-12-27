import { todayInWorkspace } from "../../common/utils/workspace-date.ts";
import { expensePaidMinor, invoicePosition, recordDay } from "../workflows/financial-position.ts";
import { minor } from "../../common/utils/money.ts";
import { allowsResource, customRole, hasModuleAccess, roleLabel } from "../access/access.service.ts";
import type { Member, Organization } from "../organizations/organization.model.ts";
import { resources } from "../organizations/organization.validation.ts";
import type { Report } from "./reports.validation.ts";

export function csv(rows: unknown[][]) {
  return (
    rows
      .map((row) =>
        row
          .map((input) => {
            let cell = String(input ?? "");
            if (/^[\s]*[=+@\-\t\r]/.test(cell) && !/^-?\d+(\.\d+)?$/.test(cell))
              cell = "'" + cell;
            return '"' + cell.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n") + "\r\n"
  );
}

function reportSource(category: string) {
  const name = category.toLowerCase();
  if (/invoice|revenue|receivable|aging|ageing/.test(name)) return "invoices";
  if (/expense|vendor|spend|payable|approval/.test(name)) return "expenses";
  if (/customer|client/.test(name)) return "customers";
  if (/team|culture|department|workspace/.test(name)) return "team";
  return "transactions";
}

export function canUseReport(workspace: Organization, member: Member, report: Report, mode: "read" | "write") {
  const role = customRole(workspace, member.role);
  if (!role) return true;
  const source = reportSource(report.category);
  return hasModuleAccess(role, "reports", mode) && allowsResource(workspace, member, source, resources[source], "read");
}

export function reportCsv(workspace: Organization, report: Report) {
  const includesDate = (value: unknown) => {
    if (!report.from && !report.to) return true;
    if (typeof value !== "string" && typeof value !== "number" && !(value instanceof Date)) return false;
    const day = recordDay(value instanceof Date ? value.toISOString() : typeof value === "number" ? new Date(value).toJSON() : value);
    if (!day) return false;
    return (
      (!report.from || day >= report.from) && (!report.to || day <= report.to)
    );
  };
  const matchesAccount = (account?: string) =>
    !report.accounts?.length || (account !== undefined && report.accounts.includes(account));
  const source = reportSource(report.category);
  if (source === "invoices" && /ageing|aging|receivable/i.test(report.category)) {
    const cutoff = report.to ?? todayInWorkspace();
    return csv([
      ["Invoice", "Customer", "Issued", "Due", "Cutoff", "Invoiced", "Paid at cutoff", "Outstanding", "Days overdue", "Date notes"],
      ...(workspace.state.invoices?.value ?? []).flatMap((row) => {
        const position = invoicePosition(workspace.state, row, cutoff);
        return position?.outstanding ? [[row.id, row.client, position.issued, position.due, cutoff, row.amount,
          position.paid, position.outstanding, position.daysOverdue, position.unverified || !position.issued ? "Legacy date missing" : ""]] : [];
      }),
    ]);
  }
  if (source === "invoices") {
    return csv([
      ["Invoice", "Customer", "Issued", "Due", "Invoiced", "Paid", "Status"],
      ...(workspace.state.invoices?.value ?? [])
        .filter((row) => includesDate(row.issueDate))
        .map((row) => [
          row.id,
          row.client,
          row.issueDate,
          row.dueDate,
          row.amount,
          row.paidAmount ?? (row.status === "Paid" ? row.amount : 0),
          row.status,
        ]),
    ]);
  }
  if (source === "expenses") {
    return csv([
      ["Expense", "Category", "Vendor", "Amount", "Date", "Approval status", "Payment status"],
      ...(workspace.state.expenses?.value ?? [])
        .filter((row) => includesDate(row.date))
        .map((row) => {
          const paid = expensePaidMinor(row, workspace.state.transactions?.value ?? []);
          return [row.description,
          row.category,
          row.vendor,
          row.amount,
          row.date,
          row.status,
          paid > 0 ? paid >= minor(row.amount) ? "Paid" : "Partially Paid" : "No payment recorded"];
        }),
    ]);
  }
  if (source === "customers") {
    return csv([
      ["Company", "Contact", "Status", "City"],
      ...(workspace.state.customers?.value ?? []).map((row) => [
        row.company,
        row.contact,
        row.status,
        row.city,
      ]),
    ]);
  }
  if (source === "team") {
    return csv([
      ["Name", "Role", "Department", "Status"],
      ...workspace.members
        .filter(
          (row) =>
            !report.departments?.length ||
            (row.department !== undefined && report.departments.includes(row.department)),
        )
        .map((row) => [row.name, roleLabel(workspace, row.role), row.department, row.status]),
    ]);
  }
  return csv([
    ["Date", "Description", "Reference", "Account", "Amount", "Type", "Status"],
    ...(workspace.state.transactions?.value ?? [])
      .filter((row) => includesDate(row.date) && matchesAccount(row.accountId) &&
        (report.category !== "Cash Flow" || row.status === "Completed"))
      .map((row) => [
        row.date,
        row.description,
        row.reference,
        row.account,
        row.amount,
        row.kind,
        row.status,
      ]),
  ]);
}
