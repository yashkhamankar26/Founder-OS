export const roleModules = [
  { id: "finances", title: "Finances", description: "Accounts, transactions, transfers, cash flow, and reconciliation.", icon: "bank" },
  { id: "invoices", title: "Invoices", description: "Invoices, receivables, and customer records.", icon: "file" },
  { id: "expenses", title: "Expenses", description: "Expense records and approvals.", icon: "receipt" },
  { id: "team", title: "Team", description: "Team directory and invitations.", icon: "team" },
  { id: "reports", title: "Reports", description: "Reports for records this role can access.", icon: "graph" },
  { id: "settings", title: "Settings", description: "Workspace settings, preferences, and integrations.", icon: "gear" },
] as const;

export type RoleModule = (typeof roleModules)[number]["id"];
export type RoleAccessLevel = "full" | "limited" | "none";
export type RoleGrants = Partial<Record<RoleModule, RoleAccessLevel>>;
export type CustomRole = { id: string; name: string; description: string; access: RoleGrants };
export type WorkspaceRoleDefinition = CustomRole & { system: boolean; assignable: boolean };

export const accessLabels: Record<RoleAccessLevel, string> = {
  full: "Full Access",
  limited: "Limited Access",
  none: "No Access",
};
