import { z } from "zod";
import { todayInWorkspace } from "../../common/utils/workspace-date.js";
import { minor } from "../../common/utils/money.js";
import { memberRole } from "../access/access.service.js";
import { memberLabel } from "../memberships/memberships.service.js";
import { scopedExpenses } from "../expenses/expenses.service.js";
import { cashFlow, recordDay, shift } from "../workflows/financial-position.js";
import { defaultSettings, rolePolicy } from "./ai-settings.js";
import type { AddRead, Context, read } from "./ai-tools.js";

const empty = z.strictObject({});
const text = z.string().trim().min(1).max(120);
const pagination = z.strictObject({ page: z.number().int().min(1).max(5000).default(1), pageSize: z.number().int().min(1).max(50).default(20) });
const directory = pagination.extend({
  search: text.optional(), department: text.optional(), designation: text.optional(),
  status: z.enum(["Active", "Pending", "Suspended"]).optional(),
  sort: z.enum(["name", "department", "designation", "status", "joinedDate"]).default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
});
const normalize = (value?: string) => (value ?? "").trim().toLowerCase();
function groupBy<T>(rows: T[], key: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const name = key(row);
    const group = groups.get(name);
    if (group) group.push(row);
    else groups.set(name, [row]);
  }
  return groups;
}
function paged<T>(rows: T[], { page, pageSize }: z.output<typeof pagination>) {
  const offset = (page - 1) * pageSize;
  return { total: rows.length, page, pageSize, hasMore: offset + pageSize < rows.length, rows: rows.slice(offset, offset + pageSize) };
}
const result = (data: unknown, path: string) => ({ data, sources: [{ label: "Open source", path }] });
const employees = ({ workspace }: Context) => workspace.members.map(member => {
  const row = memberLabel(workspace, member);
  return { id: String(row.id), name: row.name, department: row.department, designation: row.title ?? "", status: row.status,
    joinedDate: recordDay(row.joinedDate), role: row.role };
});
function counts(rows: ReturnType<typeof employees>) {
  const count = (status: string) => rows.filter(row => row.status === status).length;
  return { total: rows.length, active: count("Active"), inactive: count("Suspended"), suspended: count("Suspended"),
    pending: count("Pending"), asOf: new Date().toISOString() };
}
export function registerReadTools(add: AddRead, permission: typeof read) {
  const hr = (ctx: Context) => ctx.member.role === "HR Manager" && rolePolicy(ctx.aiSettings ?? defaultSettings, ctx.member).hr;
  const team = (ctx: Context) => hr(ctx) || permission("team")(ctx);
  const teamPath = (ctx: Context) => hr(ctx) ? "hr/employees" : "team";
  for (const name of ["get_employee_count", "get_employee_summary"]) {
    add(name, "Count all workspace employee records, including owners, active members, pending invitations and suspended members. Inactive means suspended.", team, empty,
      ctx => result(counts(employees(ctx)), teamPath(ctx)));
  }
  add("list_employees", "List employees by status, department, designation or name. Supports sorted pages.", team, directory, (ctx, args) => {
    const rows = employees(ctx).filter(row => (!args.status || row.status === args.status) &&
      (!args.department || normalize(row.department) === normalize(args.department)) &&
      (!args.designation || normalize(row.designation) === normalize(args.designation)) &&
      normalize(row.name).includes(normalize(args.search)));
    rows.sort((a, b) => (args.order === "asc" ? 1 : -1) * (normalize(a[args.sort] ?? "").localeCompare(normalize(b[args.sort] ?? "")) || a.id.localeCompare(b.id)));
    return result(paged(rows, args), teamPath(ctx));
  });
  add("search_employees", "Find employees by partial name or employee ID.", team, pagination.extend({ query: text }), (ctx, args) =>
    result(paged(employees(ctx).filter((row, i) => [row.name, row.id, ctx.workspace.members[i].employeeId].some(v => normalize(v).includes(normalize(args.query)))), args), teamPath(ctx)));
  add("get_employee_details", "Return directory information by verified membership ID. Excludes personal contact and payroll data.", team, z.strictObject({ id: text }), (ctx, args) =>
    result(employees(ctx).find(row => row.id === args.id) ?? { error: "Employee unavailable." }, teamPath(ctx)));
  add("get_department_summary", "Employee counts by department and status, including unassigned members.", team, empty, ctx => {
    const groups = groupBy(employees(ctx), row => row.department || "Unassigned");
    return result([...groups].map(([department, rows]) => ({ department, ...counts(rows) })), teamPath(ctx));
  });
  add("get_recent_joiners", "Employees who joined this calendar month by default, or within the requested number of days.", team,
    pagination.extend({ days: z.number().int().min(1).max(365).optional() }), (ctx, args) => {
      const to = todayInWorkspace();
      const from = args.days ? shift(to, 1 - args.days) : to.slice(0, 7) + "-01";
      const rows = employees(ctx);
      return result({ from, to, missingJoinDates: rows.filter(row => !row.joinedDate && row.status !== "Pending").length,
        ...paged(rows.filter(row => row.joinedDate && row.joinedDate >= from && row.joinedDate <= to), args) }, teamPath(ctx));
    });
  const daily = pagination.extend({ date: z.iso.date().optional(), status: z.enum(["Present", "Absent", "On Leave"]).optional() });
  for (const name of ["get_daily_attendance", "get_employees_on_leave"]) {
    add(name, "Daily recorded attendance by employee. Defaults to today. Unrecorded people are not absent.", hr, daily, (ctx, args) => {
      const day = args.date ?? todayInWorkspace();
      const states = new Map<string, string>();
      for (const row of ctx.workspace.hr ?? []) {
        if (!row.employee || row.day !== day) continue;
        if (row.kind === "attendance" && row.presence) states.set(row.employee, row.presence);
        if (row.kind === "leave" && row.status === "Approved") states.set(row.employee, "On Leave");
      }
      const active = employees(ctx).filter(row => row.status === "Active");
      const status = name === "get_employees_on_leave" ? "On Leave" : args.status;
      const rows = active.filter(row => states.has(row.id)).map(row => ({ name: row.name, id: row.id, status: states.get(row.id) }));
      return result({ day, unrecorded: active.length - rows.length, ...paged(rows.filter(row => !status || row.status === status), args) }, "hr/attendance");
    });
  }
  add("get_attendance_summary", "Monthly attendance totals in recorded employee-days, through today.", hr, empty, ctx => {
    const today = todayInWorkspace();
    const days = new Map<string, string>();
    const active = new Set(employees(ctx).filter(row => row.status === "Active").map(row => row.id));
    for (const row of ctx.workspace.hr ?? []) {
      if (!row.employee || !active.has(row.employee) || row.day > today || row.day.slice(0, 7) !== today.slice(0, 7)) continue;
      const key = row.day + ":" + row.employee;
      if (row.kind === "attendance" && row.presence) days.set(key, row.presence);
      if (row.kind === "leave" && row.status === "Approved") days.set(key, "On Leave");
    }
    const values = [...days.values()];
    return result({ month: today.slice(0, 7), recorded: values.length, present: values.filter(v => v === "Present").length,
      absent: values.filter(v => v === "Absent").length, onLeave: values.filter(v => v === "On Leave").length }, "hr/attendance");
  });
  for (const [name, kinds, path] of [
    ["get_pending_leave_requests", ["leave"], "leave"], ["get_pending_hr_requests", ["leave", "correction"], "requests"],
    ["get_shift_summary", ["shift"], "shifts"], ["get_recruitment_summary", ["position"], "recruitment"],
    ["get_payroll_summary", ["payroll"], "payroll"],
  ] as const) {
    add(name, "HR " + path + " records and pending counts. Payroll covers exceptions only, no salary information.", hr, pagination, (ctx, args) => {
      const rows = (ctx.workspace.hr ?? []).filter(row => (kinds as readonly string[]).includes(row.kind));
      const pending = rows.filter(row => row.status === "Pending");
      const selected = name.startsWith("get_pending") ? pending : rows;
      return result({ pending: pending.length, ...paged(selected.map(row => ({ kind: row.kind, day: row.day, status: row.status,
        employee: row.employee, ...(row.kind === "position" ? { position: row.detail } : {}) })), args) }, "hr/" + path);
    });
  }
  add("get_leave_balances", "Annual earned and remaining days after approved leave through today.", hr, pagination, ({ workspace }, args) => {
    const today = todayInWorkspace();
    const rows = workspace.members.filter(row => row.status === "Active").map(row => {
      const earned = row.hrProfile?.leave ?? null;
      const used = new Set((workspace.hr ?? []).filter(item => item.employee === String(row.id) && item.kind === "leave" &&
        item.status === "Approved" && item.day <= today && item.day.slice(0, 4) === today.slice(0, 4)).map(item => item.day)).size;
      return { id: String(row.id), name: row.name, earned, used, remaining: earned === null ? null : earned - used };
    });
    return result({ asOf: today, ...paged(rows, args) }, "hr/leave");
  });
  add("get_missing_employee_documents", "List active staff with no documents recorded or pending verification. No mandatory document checklist exists.", hr, pagination, ({ workspace }, args) =>
    result(paged(workspace.members.filter(row => row.status === "Active").map(row => ({
      name: row.name, id: String(row.id), recorded: row.hrProfile?.documents.length ?? 0,
      unverified: row.hrProfile?.documents.filter(doc => !doc.verified).length ?? 0,
    })).filter(row => !row.recorded || row.unverified), args), "hr/employees"));
  add("get_customer_count", "Count customers by account status.", permission("customers"), empty, ({ workspace }) => {
    const rows = workspace.state.customers?.value ?? [];
    return result({ total: rows.length, active: rows.filter(row => row.status === "Active").length,
      inactive: rows.filter(row => row.status === "Inactive").length, pending: rows.filter(row => row.status === "Pending").length,
      overdue: rows.filter(row => row.status === "Overdue").length }, "customers");
  });
  add("list_customers", "List customers by company and account status.", permission("customers"), pagination.extend({ search: text.optional(), status: z.enum(["Active", "Inactive", "Pending", "Overdue"]).optional() }),
    ({ workspace }, args) => result(paged((workspace.state.customers?.value ?? []).filter(row => (!args.status || row.status === args.status) &&
      normalize(row.company).includes(normalize(args.search))).map(({ id, company, status }) => ({ id, company, status })), args), "customers"));
  add("get_invoice_count", "Count invoices by stored status including drafts.", permission("invoices"), empty, ({ workspace }) => {
    const rows = workspace.state.invoices?.value ?? [];
    return result({ total: rows.length, byStatus: Object.fromEntries([...groupBy(rows, row => row.status)].map(([status, list]) => [status, list.length])) }, "invoices");
  });
  add("list_invoices", "List invoices by client or invoice ID and stored status.", permission("invoices"), pagination.extend({ search: text.optional(), status: z.enum(["Paid", "Pending", "Draft", "Overdue"]).optional() }), ({ workspace }, args) =>
    result(paged((workspace.state.invoices?.value ?? []).filter(row => (!args.status || row.status === args.status) &&
      normalize(row.client + " " + row.id).includes(normalize(args.search))).map(({ id, client, amount, status, dueDate }) => ({ id, client, amount, status, dueDate })), args), "invoices"));
  add("list_expenses", "List authorized expense records, restricted to personal claims for employees.", permission("expenses"), pagination.extend({ status: z.enum(["Pending", "Approved", "Rejected"]).optional() }),
    ({ workspace, member }, args) => result(paged(scopedExpenses(workspace.state.expenses?.value ?? [], member, memberRole(member.role))
      .filter(row => !args.status || args.status === row.status).map(({ id, amount, status, category, date }) => ({ id, amount, status, category, date })), args), memberRole(member.role) === "employee" ? "my-expenses" : "expenses"));
  for (const name of ["get_total_revenue", "get_total_expenses"]) {
    add(name, "Completed cash income or expense transactions for the requested period, default this month. Cash basis.", permission("transactions"),
      z.strictObject({ days: z.number().int().min(1).max(365).optional() }), ({ workspace }, args) => {
        const to = todayInWorkspace();
        const from = args.days ? shift(to, 1 - args.days) : to.slice(0, 7) + "-01";
        const cash = cashFlow(workspace.state, from, to);
        return result({ from, to, currency: "INR", total: name === "get_total_revenue" ? cash.inflow : cash.outflow }, "transactions");
      });
  }
  add("get_budget_summary", "Monthly expense category limits and recorded cash expenditure.", ctx => permission("categories")(ctx) && permission("transactions")(ctx), empty, ({ workspace }) => {
    const today = todayInWorkspace();
    const expenses = (workspace.state.transactions?.value ?? []).filter(row => row.kind === "Expense" && row.status === "Completed" &&
      recordDay(row.date)?.slice(0, 7) === today.slice(0, 7) && recordDay(row.date)! <= today);
    const rows = (workspace.state.categories?.value.categories ?? []).filter(row => row.type === "Expense" && row.active !== false &&
      row.budgetEnabled !== false && typeof row.budget === "number" && row.budget > 0).map(row => ({
        category: row.name, budget: row.budget, spent: expenses.filter(tx => normalize(tx.category) === normalize(row.name))
          .reduce((sum, tx) => sum + minor(Math.abs(tx.amount)), 0) / 100,
      }));
    return result({ month: today.slice(0, 7), rows }, "categories");
  });
}
