import type { RoleModule } from "@/config/roles";
import type { WorkspaceInfo } from "./api";

export function hasWorkspacePermission(workspace: WorkspaceInfo, module: RoleModule, write = false) {
  const level = workspace.permissions?.[module];
  return level === "full" || (!write && level === "limited");
}

export const customWorkspaceAreas = [
  { module: "finances", path: "finance/transactions", label: "Finances" },
  { module: "invoices", path: "finance/invoices", label: "Invoices" },
  { module: "invoices", path: "admin/customers", label: "Customers" },
  { module: "expenses", path: "finance/expenses", label: "Expenses" },
  { module: "team", path: "admin/team", label: "Team" },
  { module: "reports", path: "finance/reports", label: "Reports" },
  { module: "settings", path: "custom/settings", label: "Settings" },
] as const;

const financeSections: Partial<Record<string, RoleModule>> = {
  collections: "invoices", "cash-planning": "finances", transactions: "finances", accounts: "finances", reconciliation: "finances",
  "cash-flow": "finances", activity: "finances", categories: "finances", invoices: "invoices", expenses: "expenses", reports: "reports",
};
const editRoutes = new Set(["add", "create", "edit", "invite", "transfer", "import", "csv", "adjustment", "schedule", "record-payment"]);

export function canOpenWorkspacePage(workspace: WorkspaceInfo, path: readonly string[]) {
  const [shell, page, operation, detail] = path;
  if (shell === "hr") return workspace.role === "employee" && workspace.roleName === "HR Manager";
  if (workspace.role !== "custom") return shell === workspace.role;
  if (shell === "custom") {
    return page === "dashboard" || page === "ai" || (page === "settings" && hasWorkspacePermission(workspace, "settings"));
  }
  const write = editRoutes.has(operation) || editRoutes.has(detail);
  if (shell === "finance") {
    if (page === "automations") return true;
    if (page === "profile") return true;
    if (operation === "record-payment" && !hasWorkspacePermission(workspace, "finances", true)) return false;
    const section = financeSections[page];
    return Boolean(section && hasWorkspacePermission(workspace, section, write));
  }
  if (shell !== "admin") return false;
  if (page === "automations") return true;
  if (page === "collections") return hasWorkspacePermission(workspace, "invoices");
  if (page === "team") return hasWorkspacePermission(workspace, "team", write);
  return page === "customers" && hasWorkspacePermission(workspace, "invoices", write);
}
