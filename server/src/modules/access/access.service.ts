import type { Member, Organization } from "../organizations/organization.model.ts";
import type { ResourceKey } from "../organizations/organization.validation.ts";
import type { CustomRole, RoleAccess, RoleModule } from "./roles.validation.ts";

export type Role = "owner" | "admin" | "finance" | "finance_viewer" | "employee";

const roleNames = new Map<string, Role>([
  ["Owner", "owner"], ["Admin", "admin"], ["Organization Admin", "admin"],
  ["Finance Admin", "finance"], ["Finance Manager", "finance"], ["Finance", "finance"], ["Accountant", "finance"],
  ["Finance Viewer", "finance_viewer"],
  ["Employee", "employee"], ["Member", "employee"], ["HR Manager", "employee"], ["Sales Executive", "employee"],
]);

export const staff: readonly Role[] = ["owner", "admin", "finance"];
export const finances: readonly Role[] = ["owner", "finance"];
export const managers: readonly Role[] = ["owner", "admin"];
export const everyMember: readonly Role[] = [...staff, "employee"];

const systemRoles: Record<Role, { name: string; description: string; access: RoleAccess }> = {
  owner: { name: "Owner", description: "Full workspace access, including role management.", access: { finances: "full", invoices: "full", expenses: "full", team: "full", reports: "full", settings: "full" } },
  admin: { name: "Admin", description: "Manage operations, expenses, customers, and team members.", access: { finances: "limited", invoices: "limited", expenses: "full", team: "full", reports: "full" } },
  finance: { name: "Finance Manager", description: "Manage finances, invoices, expenses, and reports.", access: { finances: "full", invoices: "full", expenses: "full", reports: "full" } },
  finance_viewer: { name: "Finance Viewer", description: "View financial records, invoices, expenses, and reports.", access: { finances: "limited", invoices: "limited", expenses: "limited", reports: "limited" } },
  employee: { name: "Employee", description: "Submit expenses and view your own claims.", access: { expenses: "limited" } },
};

export const reservedRoleNames = [...roleNames.keys(), ...Object.keys(systemRoles)];

export function memberRole(label: string) {
  return roleNames.get(label);
}

type RolesWorkspace = { state?: Pick<Organization["state"], "roles"> };

export function customRole(workspace: RolesWorkspace, id: string) {
  return workspace.state?.roles?.value.find((role) => role.id === id);
}

export function roleAssignment(workspace: RolesWorkspace, label: string) {
  const system = memberRole(label);
  if (system) return { id: system, system: true as const };
  const custom = customRole(workspace, label);
  return custom ? { id: custom.id, system: false as const } : undefined;
}

export function roleLabel(workspace: RolesWorkspace, label: string) {
  return customRole(workspace, label)?.name ?? label;
}

export function resolveRoleInput(workspace: RolesWorkspace, label: string) {
  if (memberRole(label) || customRole(workspace, label)) return label;
  return workspace.state?.roles?.value.find((role) => role.name.toLowerCase() === label.toLowerCase())?.id;
}

export function canManageAssignment(workspace: RolesWorkspace, actor: Member, label: string) {
  if (label === "HR Manager") return memberRole(actor.role) === "owner";
  if (actor.role === "HR Manager") return label === "Employee";
  const target = roleAssignment(workspace, label);
  if (!target || target.id === "owner") return false;
  const access = memberRole(actor.role);
  if (access === "owner") return true;
  if (access === "admin") return target.system && target.id !== "admin";
  return target.id === "employee" && customRole(workspace, actor.role)?.access.team === "full";
}

export function roleCatalog(workspace: RolesWorkspace, actor: Member) {
  const builtIn = Object.entries(systemRoles).map(([id, role]) => ({
    ...role, id, system: true, assignable: canManageAssignment(workspace, actor, role.name),
  }));
  const custom = (workspace.state?.roles?.value ?? []).map((role) => ({
    ...role, system: false, assignable: canManageAssignment(workspace, actor, role.id),
  }));
  return [...builtIn, { id: "hr", name: "HR Manager", description: "Manage employees, attendance and HR requests.",
    access: systemRoles.employee.access, system: true, assignable: memberRole(actor.role) === "owner" }, ...custom];
}

type Mode = "read" | "write";
export type ModulePermission = { module: RoleModule; mode: Mode };

export function hasModuleAccess(role: CustomRole, module: RoleModule, mode: Mode) {
  const level = role.access[module];
  return level === "full" || (mode === "read" && level === "limited");
}

export function allowsAction(workspace: RolesWorkspace, member: Member, allowed: readonly Role[], permission?: ModulePermission) {
  const custom = customRole(workspace, member.role);
  return custom ? Boolean(permission && hasModuleAccess(custom, permission.module, permission.mode)) : hasRole(member.role, allowed);
}

const resourceModules: Partial<Record<ResourceKey, RoleModule>> = {
  accounts: "finances", transactions: "finances", scheduledTransfers: "finances",
  categories: "finances", reconciliation: "finances", imports: "finances",
  customers: "invoices", invoices: "invoices", invoiceDetails: "invoices",
  expenses: "expenses", team: "team", reports: "reports", settings: "settings",
};

export function allowsResource(
  workspace: RolesWorkspace,
  member: Member,
  key: ResourceKey,
  definition: { read: readonly Role[]; write: readonly Role[]; personal: boolean },
  mode: Mode,
) {
  const custom = customRole(workspace, member.role);
  if (!custom) {
    return mode === "read" ? canRead(member.role, definition.read) : canWrite(memberRole(member.role), definition.write, definition.personal);
  }
  if (definition.personal) return key === "profile" || (key === "paymentDrafts" && hasModuleAccess(custom, "invoices", mode));
  if (mode === "write" && !definition.write.length) return false;
  const module = resourceModules[key];
  return module !== undefined && hasModuleAccess(custom, module, mode);
}

export function hasRole(label: string, allowed: readonly Role[]) {
  const role = memberRole(label);
  return role !== undefined && allowed.includes(role);
}

export function canRead(label: string, allowed: readonly Role[]) {
  const role = memberRole(label);
  return role !== undefined && allowed.includes(role === "finance_viewer" ? "finance" : role);
}

export function canWrite(role: Role | undefined, allowed: readonly Role[], personal: boolean) {
  return role !== undefined && (allowed.includes(role) || (role === "finance_viewer" && personal));
}
