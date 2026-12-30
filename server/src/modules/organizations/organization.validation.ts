import { z } from "zod";
import { bad } from "../../common/errors/app-error.js";
import { generalObject, title } from "../../common/utils/record-validation.js";
import { everyMember, finances, managers, staff, type Role } from "../access/access.service.js";
import { customRolesSchema } from "../access/roles.validation.js";
import { emptyLedger, ledgerSchema } from "../accounts/accounts.validation.js";
import { categoriesSchema } from "../categories/categories.validation.js";
import { customersSchema } from "../customers/customers.validation.js";
import { expensesSchema } from "../expenses/expenses.validation.js";
import { invoiceDetailsSchema, invoicesSchema } from "../invoices/invoices.validation.js";
import { membersSchema } from "../memberships/memberships.validation.js";
import { notificationsSchema } from "../notifications/notifications.validation.js";
import { reconciliationSchema } from "../reconciliation/reconciliation.validation.js";
import { reportsSchema } from "../reports/reports.validation.js";
import { importsSchema } from "../statement-imports/statement-imports.validation.js";
import { scheduledTransfersSchema, transactionsSchema } from "../transactions/transactions.validation.js";

export const organizationId = z.string().regex(/^[a-z][a-z0-9-]{1,79}$/);
export const organizationLogo = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/;
const logo = z.string().max(2700000).regex(organizationLogo).nullable();

export const organizationDetails = z.object({
  company: title,
  businessType: title,
  industry: title,
  organizationSize: title,
  country: z.string().regex(/^[A-Z]{2}$/),
  timeZone: z.string().max(80).refine((value) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, "Select a valid time zone."),
  domain: z.union([z.hostname(), z.literal("")]).optional(),
  logo: logo.optional(),
}).strict();

export type OrganizationDetails = z.output<typeof organizationDetails>;

function resource<Schema extends z.ZodType>(read: readonly Role[], write: readonly Role[], schema: Schema, empty: z.output<Schema> | null, personal = false) {
  return { read, write, schema, empty, personal };
}

function personal<Schema extends z.ZodType>(schema: Schema, empty: z.output<Schema> | null) {
  return resource(everyMember, everyMember, schema, empty, true);
}

export const resources = {
  customers: resource(staff, managers, customersSchema, []),
  invoices: resource(staff, finances, invoicesSchema, []),
  invoiceDetails: resource(staff, finances, invoiceDetailsSchema, {}),
  expenses: resource(everyMember, everyMember, expensesSchema, []),
  transactions: resource(staff, finances, transactionsSchema, []),
  reports: resource(staff, staff, reportsSchema, []),
  accounts: resource(finances, finances, ledgerSchema, emptyLedger),
  scheduledTransfers: resource(finances, [], scheduledTransfersSchema, []),
  categories: resource(finances, finances, categoriesSchema, { categories: [], rules: [] }),
  reconciliation: resource(finances, finances, reconciliationSchema, { entries: [], history: [], imported: [] }),
  imports: resource(finances, finances, importsSchema, []),
  settings: resource(["owner"], ["owner"], z.looseObject({
    company: title, email: z.email(), logo,
  }), null),
  team: resource(managers, managers, membersSchema, []),
  roles: resource(["owner"], ["owner"], customRolesSchema, []),
  profile: personal(generalObject, null),
  notifications: personal(notificationsSchema, { items: [], preferences: [] }),
  paymentDrafts: personal(z.array(generalObject).max(100), []),
};

export type ResourceKey = keyof typeof resources;
export type ResourceValue<Key extends ResourceKey> = z.output<(typeof resources)[Key]["schema"]>;
export type Versioned<Value> = { value: Value; version: number };
export type ResourceState = { [Key in ResourceKey]?: Versioned<ResourceValue<Key>> };

export const resourceKey = z.enum(Object.keys(resources) as ResourceKey[]);
export const patchInput = z.object({
  changes: z.array(z.object({ resource: resourceKey, value: z.unknown(), version: z.number().int().nonnegative() }).strict()).min(1).max(12),
}).strict();

export function cleanJson(value: unknown, depth = 0): void {
  if (depth > 12) throw bad("This record contains too many nested fields.");
  if (value === null || typeof value !== "object") return;
  for (const [property, entry] of Object.entries(value)) {
    if (property.startsWith("$") || property.includes(".") || ["__proto__", "constructor", "prototype"].includes(property)) throw bad("Invalid record field.");
    cleanJson(entry, depth + 1);
  }
}
