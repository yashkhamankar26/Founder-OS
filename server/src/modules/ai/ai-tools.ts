import { z } from "zod";
import { registerActions, type Action, type Execution } from "./ai-actions.ts";
import { viewExpenseDraft } from "../expenses/expense-submission.service.ts";
import type { FunctionDeclaration } from "@google/genai";
import { denied } from "../../common/errors/app-error.ts";
import { minor } from "../../common/utils/money.ts";
import { todayInWorkspace } from "../../common/utils/workspace-date.ts";
import { allowsResource, memberRole } from "../access/access.service.ts";
import type { Member, Organization } from "../organizations/organization.model.ts";
import { resources, type ResourceKey } from "../organizations/organization.validation.ts";
import { cashFlow, expensePaidMinor, forecast, invoicePosition, paidMinor, recordDay, shift } from "../workflows/financial-position.ts";
import { automationProposalSettings } from "../workflows/automation.validation.ts";
import { defaultSettings, rolePolicy, type Settings } from "./ai-settings.ts";
import { registerReadTools } from "./ai-reads.ts";
import { automationInbox } from "../workflows/automation.service.ts";

export const proposalInput = automationProposalSettings;
export type Proposal = z.output<typeof proposalInput>;
type Source = { label: string; path: string };
export type ToolResult = { data: unknown; sources: Source[]; proposal?: Proposal; action?: Action; deferredInvoice?: Record<string, unknown> };
export type Context = { workspace: Organization; member: Member; aiSettings?: Settings };
export type Tool = { declaration: FunctionDeclaration; schema: z.ZodType; allowed: (ctx: Context) => boolean; run: (ctx: Context, args: unknown) => ToolResult; write: boolean; execute?: (ctx: Context, action: Action) => z.output<typeof import("../organizations/organization.validation.ts").patchInput>["changes"] | ((execution: Execution) => Promise<string>) };
export type AddRead = <T>(name: string, description: string, permitted: Tool["allowed"], schema: z.ZodType<T>, run: (ctx: Context, args: T) => ToolResult) => void;
const empty = z.strictObject({});
const period = z.strictObject({ days: z.number().int().min(1).max(365).default(30) });
const byId = z.strictObject({ id: z.string().min(1).max(120) });
export const read = (key: ResourceKey) => ({ workspace, member, aiSettings = defaultSettings }: Context) => {
  const access = rolePolicy(aiSettings, member);
  const area = key === "team" ? "hr" : key === "invoices" || key === "expenses" || key === "customers" ? key : "finance";
  return access[area] && allowsResource(workspace, member, key, resources[key], "read");
};
const owner = ({ member }: Context) => memberRole(member.role) === "owner";
const orgExpense = (ctx: Context) => memberRole(ctx.member.role) !== "employee" && read("expenses")(ctx);
const canForecast = (ctx: Context) => read("accounts")(ctx) && read("transactions")(ctx) && read("invoices")(ctx) && orgExpense(ctx);

export function businessTools() {
  const tools = new Map<string, Tool>();
  function add<T>(name: string, description: string, permitted: Tool["allowed"], schema: z.ZodType<T>, run: (ctx: Context, args: T) => ToolResult) {
    const allowed = (ctx: Context) => {
      const settings = ctx.aiSettings ?? defaultSettings;
      const access = rolePolicy(settings, ctx.member);
      if (!access.enabled || !settings.tools.data || !permitted(ctx)) return false;
      if (name === "draft_payment_reminder" || name === "propose_invoice_send") return settings.tools.drafts && settings.tools.reminders &&
        allowsResource(ctx.workspace, ctx.member, "invoices", resources.invoices, "write");
      if (name === "get_my_tasks" || name === "get_onboarding_status") return access.hr && settings.tools.tasks;
      if (name.endsWith("_automation_rule")) return settings.tools.tasks || settings.tools.reminders || settings.tools.reports;
      return true;
    };
    if (tools.has(name)) throw new Error("Duplicate AI tool " + name);
    tools.set(name, { declaration: { name, description, parametersJsonSchema: z.toJSONSchema(schema) }, schema, write: name.endsWith("_automation_rule"),
      allowed, run: (ctx, args) => {
        if (!allowed(ctx)) throw denied();
        const parsed = schema.safeParse(args ?? {});
        return parsed.success ? run(ctx, parsed.data) : { data: { error: "Invalid tool arguments." }, sources: [] };
      } });
  }
  registerActions(tools);
  registerReadTools(add, read);
  const result = (data: unknown, path?: string, label = "Open source"): ToolResult => ({ data, sources: path ? [{ path, label }] : [] });
  add("search_customers", "Look up customer IDs by company name.", read("customers"), z.strictObject({ query: z.string().trim().min(1).max(100) }),
    ({ workspace }, { query }) => result((workspace.state.customers?.value ?? []).filter(row => row.company.toLowerCase().includes(query.toLowerCase()))
      .slice(0, 10).map(({ id, company, status }) => ({ id, company, status })), "customers"));
  add("get_customer_details", "Read a customer by ID.", read("customers"), byId, ({ workspace }, { id }) => {
    const row = workspace.state.customers?.value.find(item => String(item.id) === id);
    if (!row) return result({ error: "Customer not found." });
    const { company, contact, email, status, outstanding } = row;
    return result({ id, company, contact, email, status, outstanding }, "customers/" + encodeURIComponent(id));
  });
  add("suggest_expense_category", "Choose from available expense categories.", read("expenses"), empty,
    ({ workspace, member }) => result({ categories: viewExpenseDraft(workspace, member).categories }));
  add("get_expense_draft", "Read your own draft before proposing submission.", ctx => memberRole(ctx.member.role) === "employee" && read("expenses")(ctx), empty,
    ({ member }) => result(member.expenseDraft?.fields ?? { error: "No draft." }, "raise-expense"));
  add("propose_invoice_send", "Check invoice details for a send preview. Do not send.", read("invoices"), byId,
    (ctx, args) => {
      const invoice = ctx.workspace.state.invoices?.value.find(row => String(row.id) === args.id);
      if (!invoice || invoice.status === "Paid") return result({ error: "No open invoice available." });
      return result({ id: args.id, client: invoice.client, amount: invoice.amount, dueDate: invoice.dueDate,
        status: invoice.status, delivery: "Preview only. Review the invoice before sending." }, "invoices/" + encodeURIComponent(args.id));
    });
  const cashSummary = ({ workspace }: Context, { days }: { days: number }) => {
    const to = todayInWorkspace();
    const from = shift(to, 1 - days);
    return result({ from, to, currency: "INR", ...cashFlow(workspace.state, from, to) }, "transactions", "Recorded transactions");
  };
  add("get_financial_summary", "Recorded cash inflow, outflow and net movement over a period, not accounting profit", read("transactions"), period, cashSummary);
  add("get_revenue_summary", "Invoice amounts issued and separately recorded cash inflows for the requested period", (ctx) =>
    read("invoices")(ctx) && read("transactions")(ctx), period, ({ workspace }, { days }) => {
      const to = todayInWorkspace();
      const from = shift(to, 1 - days);
      const invoices = (workspace.state.invoices?.value ?? []).filter((row) => {
        const issued = recordDay(row.issueDate);
        return row.status !== "Draft" && issued && issued >= from && issued <= to;
      });
      return result({ from, to, invoiced: invoices.reduce((n, row) => n + minor(row.amount), 0) / 100,
        invoiceCount: invoices.length, cashInflow: cashFlow(workspace.state, from, to).inflow }, "invoices", "Invoices");
    });
  add("get_expense_summary", "Submitted expense totals and counts by approval status over the requested period. Employees see only their own claims.", read("expenses"), period, ({ workspace, member }, { days }) => {
    const to = todayInWorkspace();
    const from = shift(to, 1 - days);
    const totals = { Pending: 0, Approved: 0, Rejected: 0 };
    const counts = { Pending: 0, Approved: 0, Rejected: 0 };
    for (const row of workspace.state.expenses?.value ?? []) {
      if (memberRole(member.role) === "employee" && row.createdBy !== member.userId) continue;
      const date = recordDay(row.date);
      if (date && date >= from && date <= to) {
        totals[row.status] += minor(row.amount);
        counts[row.status]++;
      }
    }
    return result({ from, to, counts, pending: totals.Pending / 100, approved: totals.Approved / 100, rejected: totals.Rejected / 100 },
      memberRole(member.role) === "employee" ? "my-expenses" : "expenses", "Expense submissions");
  });
  add("get_cash_balance", "Current available cash and whether starting balances are missing", read("accounts"), empty, ({ workspace }) => {
    const today = todayInWorkspace();
    const plan = forecast({ ...workspace, workflow: undefined, state: { accounts: workspace.state.accounts } }, today);
    return result({ asOf: today, available: plan.available, missingOpeningBalances: plan.missing.length,
      noActiveAccounts: !(workspace.state.accounts?.value.accounts ?? []).some(row => row.status !== "Locked"), currency: "INR" }, "accounts", "Cash accounts");
  });
  add("get_cash_forecast", "30-day cash forecast including missing data and upcoming scheduled payments", canForecast, empty, ({ workspace }) => {
    const plan = forecast(workspace, todayInWorkspace());
    return result({ from: plan.from, to: plan.to, lowest: plan.lowest, closing: plan.closing, upcoming: plan.upcoming,
      missingOpeningBalances: plan.missing.length, excludedUndatedRecords: plan.undated.length,
      complete: plan.available !== null && plan.undated.length === 0 }, "cash-plan", "Cash planning");
  });
  add("get_upcoming_payments", "Scheduled cash outflows in the next 30 days from Cash Planning", canForecast, empty, ({ workspace }) => {
    const plan = forecast(workspace, todayInWorkspace());
    return result({ from: plan.from, to: plan.to, total: plan.upcoming, excludedUndatedRecords: plan.undated.length,
      rows: plan.lines.filter((row) => row.amount < 0).slice(0, 12).map(({ id, source, date, amount }) => ({ id, source, date, amount: -amount })) },
      "cash-plan", "Cash planning");
  });
  for (const overdue of [false, true]) add(overdue ? "get_overdue_invoices" : "get_outstanding_invoices",
    overdue ? "Overdue customer invoices as of today" : "Outstanding customer invoices as of today", read("invoices"),
    z.strictObject({ page: z.number().int().min(1).max(5000).default(1), pageSize: z.number().int().min(1).max(50).default(20) }), ({ workspace }, { page, pageSize }) => {
      const today = todayInWorkspace();
      const rows = (workspace.state.invoices?.value ?? []).flatMap((invoice) => {
        const position = invoicePosition(workspace.state, invoice, today);
        return position && position.outstanding > 0 && (!overdue || position.daysOverdue > 0)
          ? [{ id: String(invoice.id), client: invoice.client, due: position.due, daysOverdue: position.daysOverdue, outstanding: position.outstanding }] : [];
      }).sort((a, b) => b.daysOverdue - a.daysOverdue || b.outstanding - a.outstanding);
      return result({ asOf: today, count: rows.length, outstanding: rows.reduce((sum, row) => sum + minor(row.outstanding), 0) / 100,
        page, pageSize, hasMore: page * pageSize < rows.length, rows: rows.slice((page - 1) * pageSize, page * pageSize) }, "collections", "Invoice collections");
    });
  add("get_invoice_details", "Current totals and payment position for one invoice ID", read("invoices"), byId, ({ workspace }, { id }) => {
    const invoice = workspace.state.invoices?.value.find((row) => String(row.id) === id);
    return invoice ? result({ id, status: invoice.status, amount: invoice.amount, ...invoicePosition(workspace.state, invoice, todayInWorkspace()) },
      "invoices/" + encodeURIComponent(id), "Invoice " + id) : result({ error: "Invoice unavailable." });
  });
  add("draft_payment_reminder", "Prepare a text reminder for an unpaid invoice. Never send it.", read("invoices"), byId, ({ workspace }, { id }) => {
    const row = workspace.state.invoices?.value.find(invoice => String(invoice.id) === id);
    if (!row || row.status === "Draft" || minor(row.amount) <= paidMinor(row)) return result({ error: "No payable balance." });
    return result({ subject: "Payment reminder for " + id, body: "Please arrange payment of ₹" +
      ((minor(row.amount) - paidMinor(row)) / 100).toFixed(2) + " for invoice " + id + ". Thank you." }, "collections", "Review in Collections");
  });
  add("get_collection_followups", "Due dates and promised payment dates for open collection follow-ups", read("invoices"), empty, ({ workspace }) => {
    const open = new Set((workspace.state.invoices?.value ?? []).filter((row) => row.status !== "Draft" && minor(row.amount) > paidMinor(row)).map((row) => String(row.id)));
    return result({ rows: (workspace.workflow?.followUps ?? []).filter((row) => open.has(row.invoiceId))
      .slice(0, 12).map(({ invoiceId, next, promise }) => ({ invoiceId, next, promise })) }, "collections", "Collection follow-ups");
  });
  for (const kind of ["pending", "approved_unpaid", "mine"] as const) {
    add(kind === "mine" ? "get_my_expenses" : "get_" + kind + "_expenses",
      kind === "mine" ? "Own expenses and reimbursement status" : "Workspace expenses with " + kind.replace("_", " ") + " status",
      kind === "mine" ? read("expenses") : orgExpense, empty, ({ workspace, member }) => {
        const tx = workspace.state.transactions?.value ?? [];
        const rows = (workspace.state.expenses?.value ?? []).flatMap((row) => {
          if (kind === "mine" && row.createdBy !== member.userId) return [];
          const unpaid = Math.max(0, minor(row.amount) - expensePaidMinor(row, tx)) / 100;
          if (kind === "pending" && row.status !== "Pending") return [];
          if (kind === "approved_unpaid" && (row.status !== "Approved" || !row.reimbursable || !unpaid)) return [];
          return [{ id: String(row.id), date: recordDay(row.date), amount: row.amount, status: row.status,
            reimbursementOutstanding: row.status === "Approved" && row.reimbursable ? unpaid : null }];
        });
        return result({ count: rows.length, rows: rows.slice(0, 12) }, kind === "mine" ? "my-expenses" : "expenses", "Expenses");
      });
  }
  add("get_pending_automation_tasks", "Open automation tasks assigned to the authenticated member only.", ctx => (ctx.aiSettings ?? defaultSettings).tools.tasks, empty, ctx => {
    const access = rolePolicy(ctx.aiSettings ?? defaultSettings, ctx.member);
    const rows = automationInbox(ctx.workspace, ctx.member).filter(row => !row.done && (
      row.template === "onboarding" ? access.hr : row.template === "expense" ? access.expenses :
      row.template === "collections" ? access.invoices : access.finance && read("accounts")(ctx)));
    return result({ count: rows.length, rows: rows.slice(0, 20).map(({ template, date, title }) => ({ template, date, title })) }, "automations");
  });
  add("get_my_tasks", "Onboarding checklist items currently assigned to the signed-in member", () => true, empty, ({ workspace, member }) =>
    result((workspace.automation?.items ?? []).filter((row) => row.assignee === String(member.id) && row.template === "onboarding" &&
      workspace.automation?.rules.some((rule) => rule.template === row.template && rule.version === row.version && rule.enabled))
      .slice(0, 20).map(({ id, title, done }) => ({ id, title, done: Boolean(done) })), "automations", "Automation inbox"));
  add("get_onboarding_status", "Onboarding checklist status for your own account. HR managers can also review workforce onboarding records.", () => true, empty, ctx => {
    if (ctx.member.role !== "HR Manager") return tools.get("get_my_tasks")!.run(ctx, {});
    const rows = (ctx.workspace.hr ?? []).filter(row => row.kind === "onboarding");
    return result({ pending: rows.filter(row => row.status === "Pending").length,
      rows: rows.slice(-20).map(({ employee, day, status }) => ({ employee, day, status })) }, "hr/onboarding");
  });
  add("get_expense_details", "Approval and reimbursement state for one authorized expense ID", read("expenses"), byId, (ctx, { id }) => {
    const row = ctx.workspace.state.expenses?.value.find((row) => String(row.id) === id &&
      (orgExpense(ctx) || row.createdBy === ctx.member.userId));
    if (!row) return result({ error: "Expense unavailable." });
    return result({ id, status: row.status, amount: row.amount, expenseDate: recordDay(row.date),
      reimbursementRecorded: expensePaidMinor(row, ctx.workspace.state.transactions?.value ?? []) / 100 },
      orgExpense(ctx) ? "expenses/" + encodeURIComponent(id) : "my-expenses", "Expense " + id);
  });
  add("get_customer_summary", "Customer counts by account status without contact information", read("customers"), empty, ({ workspace }) => {
    const rows = workspace.state.customers?.value ?? [];
    return result({ count: rows.length, active: rows.filter((row) => row.status === "Active").length,
      overdue: rows.filter((row) => row.status === "Overdue").length }, "customers", "Customers");
  });
  add("get_automation_rules", "Workspace automation rules, enabled state and schedules.", owner, empty, ctx =>
    result((ctx.workspace.automation?.rules ?? []).filter(rule => canPropose(ctx, rule.template))
      .map(({ template, enabled, timezone, hour, days, leadDays }) => ({ template, enabled, timezone, hour, days, leadDays })), "automations"));
  add("get_automation_history", "Workspace automation rules and recent execution outcomes", owner, empty, ctx =>
    result({ rules: (ctx.workspace.automation?.rules ?? []).filter(rule => canPropose(ctx, rule.template)).map(({ template, enabled }) => ({ template, enabled })),
      runs: (ctx.workspace.automation?.runs ?? []).filter(run => canPropose(ctx, run.template)).slice(-15).map(({ template, status, attempts, result }) => ({ template, status, attempts, result })) }, "automations", "Automation Centre"));
  add("get_failed_automations", "Recent failed automation runs with recorded reasons", owner, empty, ctx =>
    result({ rows: (ctx.workspace.automation?.runs ?? []).filter((row) => row.status === "Failed" && canPropose(ctx, row.template)).slice(-15)
      .map(({ template, attempts, result, finishedAt }) => ({ template, attempts, reason: result, finishedAt })) },
    "automations", "Automation run history"));
  add("propose_automation_rule", "Prepare a rule using an existing template. No rule is saved or enabled by this tool.", owner, proposalInput, (ctx, proposal) => {
    if (!canPropose(ctx, proposal.template)) return result({ error: "This automation is disabled in AI Settings." });
    return { data: { proposal, message: "Waiting for explicit Founder OS confirmation." }, sources: [], proposal };
  });
  for (const name of ["pause_automation_rule", "update_automation_rule"]) {
    const pause = name === "pause_automation_rule";
    add(name, pause ? "Preview pausing an existing automation by template." : "Preview revised settings for an existing automation.",
      owner, pause ? z.strictObject({ template: proposalInput.shape.template }) : proposalInput, (ctx, input) => {
        const rule = ctx.workspace.automation?.rules.find(row => row.template === input.template);
        if (!rule) return result({ error: "No existing rule for this template." });
        const settings = pause ? proposalInput.parse({ ...Object.fromEntries(Object.keys(proposalInput.shape).map(key => [key, rule[key as keyof typeof rule]])), enabled: false }) : input;
        return tools.get("propose_automation_rule")!.run(ctx, settings);
      });
  }
  return tools;
}

export function canPropose(ctx: Context, template: Proposal["template"]) {
  const settings = ctx.aiSettings ?? defaultSettings;
  const access = rolePolicy(settings, ctx.member);
  if (!owner(ctx) || !settings.tools.data || !access.enabled) return false;
  if (template === "weekly-report") return settings.tools.reports && access.finance;
  if (template === "collections") return settings.tools.reminders && access.invoices;
  if (template === "onboarding") return settings.tools.tasks && access.hr;
  if (template === "expense") return settings.tools.tasks && access.expenses;
  return settings.tools.reminders && canForecast(ctx);
}
