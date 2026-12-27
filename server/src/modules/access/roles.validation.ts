import { z } from "zod";
import { bad } from "../../common/errors/app-error.ts";

export const roleModules = ["finances", "invoices", "expenses", "team", "reports", "settings"] as const;
export type RoleModule = (typeof roleModules)[number];
const access = z.enum(["full", "limited", "none"]);
const roleSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(50),
  description: z.string().trim().min(1).max(180),
  access: z.partialRecord(z.enum(roleModules), access),
}).strict();

export type CustomRole = z.output<typeof roleSchema>;
export type RoleAccess = CustomRole["access"];
export const customRolesSchema = z.array(roleSchema).max(100);

export function checkRoleDefinitions(roles: CustomRole[], reservedNames: Iterable<string>) {
  const ids = new Set<string>();
  const names = new Set(Array.from(reservedNames, (name) => name.toLowerCase()));
  for (const role of roles) {
    const name = role.name.toLowerCase();
    if (ids.has(role.id) || names.has(name) || /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(name)) {
      throw bad("Use a unique role name and ID. System role names are reserved.");
    }
    ids.add(role.id);
    names.add(name);
  }
}
