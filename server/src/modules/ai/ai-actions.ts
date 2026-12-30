import { randomUUID } from "node:crypto";
import { z } from "zod";
import { title } from "../../common/utils/record-validation.js";
import { denied, conflict } from "../../common/errors/app-error.js";
import { allowsResource, memberRole } from "../access/access.service.js";
import { resources } from "../organizations/organization.validation.js";
import { viewExpenseDraft, saveExpenseDraft, submitEmployeeExpense } from "../expenses/expense-submission.service.js";
import { draftInput, submissionInput } from "../expenses/expense-submission.validation.js";
import type { Database } from "../../config/database.js";
import type { ServerConfig } from "../../config/env.js";
import type { SendMail } from "../../infrastructure/email/mailer.js";
import { memberLabel } from "../memberships/memberships.service.js";
import { completeOnboardingItem } from "../workflows/automation.service.js";
import { defaultSettings, rolePolicy } from "./ai-settings.js";
import type { Context, Tool, ToolResult } from "./ai-tools.js";

export type Action = {
  id: string; name: string; args: Record<string, unknown>; createdAt: string; expiresAt: string;
  version: number; recordId: string; path: string; status: "pending" | "executing" | "succeeded" | "failed" | "cancelled" | "expired";
  error?: string;
  followUp?: Record<string, unknown>;
  next?: Action;
  preview?: Record<string, unknown>;
};
export type Execution = { db: Database; config: ServerConfig; sendMail: SendMail; action: Action };
export type Operation = ({ value: unknown; path: string } | { path: string; commit: (execution: Execution) => Promise<string> }) & { preview?: Record<string, unknown> };
const fields = z.strictObject({
  company: title, contact: title, email: z.email().max(250),
  legalName: title.optional(), phone: z.string().trim().max(40).optional(),
  billingAddress: z.string().max(500).optional(), city: title.optional(),
  gstin: z.string().max(15).optional(), paymentTerms: title.optional(), notes: z.string().max(1000).optional(),
});
const normalize = (value: string) => value.trim().toLowerCase();
const invoice = z.strictObject({ customerId: title, description: title, amount: z.number().positive().max(1e12).multipleOf(0.01),
  issueDate: z.iso.date(), dueDate: z.iso.date() });
export const deferredInvoice = invoice.omit({ customerId: true });
export function registerActions(tools: Map<string, Tool>) {
  function register<T extends Record<string, unknown>>(name: string, description: string, resource: "customers" | "invoices" | "expenses" | "team" | "reports" | "onboarding",
    schema: z.ZodType<T>, handler: (ctx: Context, args: T, id: string) => { error: string } | Operation) {
    const allowed = ({ workspace, member, aiSettings = defaultSettings }: Context) => resource === "onboarding"
      ? aiSettings.enabled && aiSettings.tools.data && aiSettings.tools.tasks && rolePolicy(aiSettings, member).enabled && rolePolicy(aiSettings, member).hr
      :
      aiSettings.enabled && aiSettings.tools.data && (resource === "reports" ? aiSettings.tools.reports : aiSettings.tools.drafts) && rolePolicy(aiSettings, member).enabled &&
      rolePolicy(aiSettings, member)[resource === "team" ? "hr" : resource === "reports" ? "finance" : resource] &&
      (resource !== "reports" || allowsResource(workspace, member, "transactions", resources.transactions, "read")) &&
      (resource !== "expenses" || memberRole(member.role) === "employee") &&
      (resource !== "invoices" || (rolePolicy(aiSettings, member).customers && allowsResource(workspace, member, "customers", resources.customers, "read"))) &&
      allowsResource(workspace, member, resource, resources[resource], "write");
    const version = (ctx: Context) => resource === "team" ? ctx.workspace.teamVersion :
      resource === "expenses" || resource === "onboarding" ? ctx.workspace.version : ctx.workspace.state[resource]?.version ?? 0;
    const validate = (ctx: Context, args: unknown) => {
      if (!allowed(ctx)) throw denied();
      return schema.safeParse(args);
    };
    tools.set(name, {
      declaration: { name, description, parametersJsonSchema: z.toJSONSchema(schema) }, schema, allowed, write: true,
      run(ctx, args): ToolResult {
        const parsed = validate(ctx, args);
        if (!parsed.success) return { data: { errors: parsed.error.issues.map(issue => issue.path.join(".") + ": " + issue.message) }, sources: [] };
        const recordId = typeof parsed.data.id === "string" ? parsed.data.id : (resource === "invoices" ? "INV-" : resource === "customers" ? "CUS-" : "") + randomUUID();
        const result = handler(ctx, parsed.data, recordId);
        if ("error" in result) return { data: result, sources: [] };
        const now = Date.now();
        return { data: { status: "pending confirmation", tool: name, instruction: "Wait for confirmation. No record has been saved." }, sources: [],
          action: { id: randomUUID(), name, args: parsed.data, preview: result.preview, recordId, path: result.path, status: "pending",
            version: version(ctx), createdAt: new Date(now).toISOString(), expiresAt: new Date(now + 600000).toISOString() } };
      },
      execute(ctx, action) {
        const parsed = validate(ctx, action.args);
        if (!parsed.success || version(ctx) !== action.version) throw conflict("Record changed. Request a new preview.");
        const result = handler(ctx, parsed.data, action.recordId);
        if ("error" in result) throw conflict(result.error);
        if ("commit" in result) return result.commit;
        if (resource === "onboarding") throw denied();
        return [{ resource, version: action.version, value: result.value }];
      },
    });
  }
  register("create_customer", "Propose a customer. Ask for company, primary contact and email if missing. Never invent details.", "customers", fields,
    ({ workspace }, args, id) => {
      const rows = workspace.state.customers?.value ?? [];
      if (rows.some(row => normalize(row.company) === normalize(args.company) || normalize(row.email) === normalize(args.email)))
        return { error: "Possible duplicate customer. Search existing customers first." };
      return { path: "customers/" + id, value: [...rows, { city: "", ...args, id, status: "Active", totalBilled: 0, outstanding: 0, paidInvoices: 0, overdueInvoices: 0 }] };
    });
  const target = z.strictObject({ id: title });
  register("update_task_status", "Mark a personally assigned onboarding checklist item complete by ID.", "onboarding", target,
    ({ workspace, member }, _, id) => {
      const item = workspace.automation?.items.find(row => row.id === id && row.assignee === String(member.id) && row.template === "onboarding" && !row.done);
      if (!item || !workspace.automation?.rules.some(row => row.template === item.template && row.version === item.version && row.enabled))
        return { error: "No open assigned checklist item." };
      return { path: "automations", preview: { task: item.title, status: "Complete" }, commit: async ({ db }) => {
        await completeOnboardingItem(db, workspace, member, id);
        return id;
      } };
    });
  for (const archive of [false, true]) {
    register(archive ? "archive_customer" : "update_customer", archive ? "Mark an existing customer inactive by ID." : "Change specified customer fields by ID.",
      "customers", archive ? target : target.extend(fields.partial().shape), ({ workspace }, args, id) => {
        const rows = workspace.state.customers?.value ?? [];
        const old = rows.find(row => String(row.id) === id);
        if (!old) return { error: "Customer not found." };
        const { id: _id, ...changes } = args;
        if (!archive && !Object.keys(changes).length) return { error: "Specify fields to change." };
        const next = { ...old, ...changes, ...(archive ? { status: "Inactive" } : {}) };
        if (rows.some(row => row !== old && (normalize(row.company) === normalize(next.company) ||
          (next.email && normalize(row.email) === normalize(next.email))))) return { error: "Possible duplicate customer." };
        return { path: "customers/" + encodeURIComponent(id), preview: { customer: old.company, ...(archive ? { status: "Inactive" } : {}) }, value: rows.map(row => row === old ? next : row) };
      });
  }
  for (const edit of [false, true]) {
    register(edit ? "update_invoice_draft" : "create_invoice", "Prepare a draft only. Use a verified customer ID, description, INR amount, issue and due dates. For a new customer request create_customer first and omit customerId until confirmed.",
      "invoices", edit ? invoice.extend({ id: title }) : invoice, ({ workspace }, args, id) => {
        const customer = workspace.state.customers?.value.find(row => String(row.id) === args.customerId && row.status !== "Inactive");
        const rows = workspace.state.invoices?.value ?? [];
        const previous = rows.find(row => String(row.id) === id);
        if (!customer || args.dueDate < args.issueDate) return { error: "Select an active customer and valid dates." };
        if (edit && (!previous || previous.status !== "Draft" || previous.paidAmount)) return { error: "Only unpaid drafts can be edited." };
        const record = { id, customerId: customer.id, client: customer.company, issueDate: args.issueDate, dueDate: args.dueDate, amount: args.amount, status: "Draft",
          details: { lines: [{ description: args.description, hsn: "", quantity: 1, rate: args.amount, gst: 0 }], notes: "", taxType: "None",
            paymentTerms: customer.paymentTerms ?? "", autoReminders: false, currency: "INR", currencyEnabled: false } };
        return { path: "invoices/" + encodeURIComponent(id), preview: { customer: customer.company, status: "Draft" }, value: edit ? rows.map(row => row === previous ? record : row) : [record, ...rows] };
      });
  }
  const draft = draftInput.shape.fields.partial().extend({ title }).omit({ project: true });
  for (const name of ["create_expense_draft", "update_expense_draft", "submit_expense"]) {
    register(name, "Employee personal expense. Use a decimal string for amount. Submit only the existing draft with explicit confirmation.", "expenses",
      name === "submit_expense" ? z.strictObject({}) : name === "update_expense_draft" ? draft.partial() : draft, ({ workspace, member }, args) => {
        const old = member.expenseDraft;
        if (!!old !== (name !== "create_expense_draft")) return { error: old ? "A draft exists. Update it instead." : "Create a draft first." };
        const input = { fields: { date: "", category: "", amount: "", method: "", project: "", notes: "", ...old?.fields, ...args },
          revision: old?.revision ?? null, ...(old?.receipt ? { receipt: { kind: "draft" } } : {}), ...(old?.resubmitId ? { resubmitId: old.resubmitId } : {}) };
        if (name === "submit_expense") {
          const parsed = submissionInput.safeParse({ ...input, submissionId: randomUUID() });
          if (!parsed.success) return { error: "Complete the draft title, date, category, amount and payment method before submission." };
          return { path: "my-expenses", preview: parsed.data.fields, commit: async ({ db, config, sendMail, action }) =>
            (await submitEmployeeExpense(db, config, sendMail, workspace, member, { ...parsed.data, submissionId: action.id })).id };
        }
        const parsed = draftInput.safeParse(input);
        if (!parsed.success) return { error: "Invalid draft fields." };
        return { path: "raise-expense", preview: parsed.data.fields, commit: async ({ db, action }) => (await saveExpenseDraft(db, workspace, member, parsed.data, action.recordId)).revision };
      });
  }
  register("generate_report", "Create a cash transactions report for the requested date range, downloadable in Reports.", "reports",
    z.strictObject({ name: title, from: z.iso.date(), to: z.iso.date() }), ({ workspace }, args, id) => {
      if (args.to < args.from) return { error: "Choose a valid date range." };
      return { path: "reports", preview: { category: "Transactions" }, value: [{ ...args, id, category: "Transactions", status: "Ready" }, ...(workspace.state.reports?.value ?? [])] };
    });
  register("update_employee_details", "Update an employee's name by member ID. No role or status changes.", "team",
    z.strictObject({ id: title, name: title }), ({ workspace }, args, id) => {
      const member = workspace.members.find(row => String(row.id) === id && memberRole(row.role) === "employee");
      if (!member) return { error: "Employee unavailable." };
      return { path: "team", preview: { previousName: member.name }, value: workspace.members.map(row =>
        row === member ? { ...memberLabel(workspace, row), name: args.name } : memberLabel(workspace, row)) };
    });
  register("invite_employee", "Invite an employee by name and email. Confirmation sends an invitation.", "team",
    z.strictObject({ name: title, email: z.email() }), ({ workspace }, args, id) => {
      if (workspace.members.some(row => normalize(row.email) === normalize(args.email))) return { error: "Member already exists." };
      return { path: "team", preview: { role: "Employee", delivery: "Send invitation email" }, value: [...workspace.members.map(row => memberLabel(workspace, row)), { ...args, id, role: "Employee", status: "Pending" }] };
    });
}
