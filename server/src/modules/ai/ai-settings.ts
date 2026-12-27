import { z } from "zod";
import type { Member } from "../organizations/organization.model.ts";
import { memberRole } from "../access/access.service.ts";

const access = z.strictObject({
  enabled: z.boolean(), finance: z.boolean(), expenses: z.boolean(), invoices: z.boolean(),
  customers: z.boolean(), hr: z.boolean(), projects: z.literal(false),
});
export const settingsInput = z.strictObject({
  enabled: z.boolean(), monthlyRequests: z.number().int().min(1).max(10000),
  name: z.string().trim().min(1).max(60),
  behaviour: z.string().trim().min(1).max(2000),
  roles: z.strictObject({ owner: access, admin: access, finance: access, employee: access, custom: access }),
  tools: z.strictObject({ drafts: z.boolean(), tasks: z.boolean(), reports: z.boolean(), reminders: z.boolean(), data: z.boolean() }),
});
export type Settings = z.output<typeof settingsInput>;
export const defaultSettings: Settings = {
  enabled: false, monthlyRequests: 300, name: "Founder OS AI",
  behaviour: "Be concise, practical and action-oriented. Use Indian business context and INR. Provide clear insights and next steps for finance, expenses, collections, cash planning and team operations.",
  roles: {
    owner: { enabled: true, finance: true, expenses: true, invoices: true, customers: true, hr: true, projects: false },
    admin: { enabled: true, finance: true, expenses: true, invoices: true, customers: true, hr: true, projects: false },
    finance: { enabled: true, finance: true, expenses: true, invoices: true, customers: true, hr: false, projects: false },
    employee: { enabled: true, finance: false, expenses: true, invoices: false, customers: false, hr: true, projects: false },
    custom: { enabled: true, finance: true, expenses: true, invoices: true, customers: true, hr: true, projects: false },
  },
  tools: { drafts: true, tasks: true, reports: true, reminders: true, data: true },
};
export function rolePolicy(settings: Settings, member: Member) {
  const role = memberRole(member.role);
  return settings.roles[role === "finance_viewer" ? "finance" : role ?? "custom"];
}
