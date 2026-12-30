import { randomUUID } from "node:crypto";
import type { Database } from "../../config/database.js";
import { bad, conflict, denied, missing } from "../../common/errors/app-error.js";
import { minor } from "../../common/utils/money.js";
import { allowsResource, memberRole } from "../access/access.service.js";
import type { Member, Organization } from "../organizations/organization.model.js";
import { resources, type ResourceKey } from "../organizations/organization.validation.js";
import { canUseReport } from "../reports/reports.service.js";
import type { Report } from "../reports/reports.validation.js";
import { expensePaidMinor, forecast, paidMinor, recordDay, shift } from "./financial-position.js";
import type { AutomationItem, AutomationState, Rule, Run, Template, automationSettings } from "./automation.validation.js";
import type { z } from "zod";

const active = (run: Run) => run.status === "Queued" || run.status === "Running";
const linkedResources: Partial<Record<Template, readonly ResourceKey[]>> = {
  expense: ["expenses", "transactions"],
  collections: ["invoices", "transactions"],
  onboarding: ["team"],
  "cash-risk": ["transactions", "invoices", "expenses", "accounts"],
};
const labels = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const empty = (): AutomationState => ({ rules: [], runs: [], items: [] });
const live = (workspace: Organization, id: string) =>
  workspace.members.find((member) => String(member.id) === id && member.status === "Active" && member.userId);
const access = (workspace: Organization, member: Member, key: ResourceKey, mode: "read" | "write" = "read") =>
  allowsResource(workspace, member, key, resources[key], mode);

export function localAutomationTime(date: Date, timezone: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
  }).formatToParts(date).map(({ type, value }) => [type, value]));
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  return { day, hour: Number(parts.hour), weekday: new Date(day).getUTCDay() };
}

function enqueue(state: AutomationState, rule: Rule, id: string, trigger: Run["trigger"], at: string) {
  if (state.runs.some((row) => row.id === id)) return;
  if (state.runs.filter(active).length >= 100) throw conflict("Automation queue is full. Wait for the worker or pause a rule.");
  state.runs = [...state.runs.filter(active), ...state.runs.filter((run) => !active(run)).slice(-200),
    { id, template: rule.template, version: rule.version, rule: { ...rule }, trigger, status: "Queued", dueAt: at, attempts: 0 }];
}

// The outbox entry and business update share the same versioned MongoDB replace.
export function enqueueAutomationChanges(workspace: Organization, keys: ReadonlySet<ResourceKey>, now = new Date()) {
  const state = workspace.automation;
  if (!state) return;
  const at = now.toISOString();
  for (const rule of state.rules) {
    if (!rule.enabled || !linkedResources[rule.template]?.some((key) => keys.has(key))) continue;
    // Coalesce edits while an earlier run is queued. An in-flight run reads the
    // latest records and uses the workspace version to guard its commit.
    if (state.runs.some((row) => row.template === rule.template && row.version === rule.version && row.status === "Queued")) continue;
    enqueue(state, rule, `${rule.template}:${rule.version}:change:${workspace.version + 1}`, "business-change", at);
  }
}

export function automationProjection(workspace: Organization, rule: Rule, now: Date) {
  const creator = live(workspace, rule.creator);
  if (!creator || memberRole(creator.role) !== "owner") throw denied();
  const { day } = localAutomationTime(now, rule.timezone);
  const activationDay = localAutomationTime(new Date(rule.activatedAt), rule.timezone).day;
  const rows: AutomationItem[] = [];
  const transactions = workspace.state.transactions?.value ?? [];
  const expenses = workspace.state.expenses?.value ?? [];
  const invoices = workspace.state.invoices?.value ?? [];
  const members = workspace.members.filter((member) => member.status === "Active" && Boolean(member.userId));
  const choose = (allowed: (member: Member) => boolean, escalated = false, preferredRole = "finance") => {
    const preferred = (escalated ? [rule.fallback, rule.assignee] : [rule.assignee, rule.fallback])
      .flatMap((id) => id ? [live(workspace, id)] : []).find((member) => member && allowed(member));
    return preferred ?? members.find((member) => memberRole(member.role) === preferredRole && allowed(member)) ??
      (allowed(creator) ? creator : undefined);
  };
  function item(id: string, assignee: Member | undefined, title: string, detail: string, link?: string) {
    if (!assignee || rows.length >= 100) return;
    rows.push({ id: rule.template + ":" + id, template: rule.template, version: rule.version,
      assignee: String(assignee.id), title, detail, date: day, link });
  }
  let report: Report | undefined;
  switch (rule.template) {
    case "expense":
      for (const expense of expenses) {
        if (!expense.submittedAt || expense.submittedAt < rule.activatedAt) continue;
        const permitted = (member: Member) => member.userId !== expense.createdBy && access(workspace, member, "expenses", "write") &&
          (memberRole(member.role) === "owner" || workspace.workflow?.approvalLimit == null ||
            minor(expense.amount) <= minor(workspace.workflow.approvalLimit));
        const escalated = localAutomationTime(new Date(expense.submittedAt), rule.timezone).day <= shift(day, -rule.waitDays);
        if (expense.status === "Pending") item(String(expense.id), choose(permitted, escalated), "Review submitted expense",
          labels.format(expense.amount) + (escalated ? " · Escalated" : " · Pending approval"), "expenses/" + encodeURIComponent(expense.id));
        const due = minor(expense.amount) - expensePaidMinor(expense, transactions);
        if (expense.status === "Approved" && expense.reimbursable && due > 0) item(String(expense.id),
          choose((member) => access(workspace, member, "expenses", "write") && access(workspace, member, "accounts", "write")),
          "Record expense payment", labels.format(due / 100) + " outstanding", "expenses/" + encodeURIComponent(expense.id));
      }
      break;
    case "collections":
      for (const invoice of invoices) {
        const due = recordDay(invoice.dueDate);
        const issued = recordDay(invoice.issueDate);
        const remaining = minor(invoice.amount) - paidMinor(invoice);
        if (!due || !issued || issued < activationDay || invoice.status === "Draft" || remaining <= 0 || due > shift(day, rule.leadDays)) continue;
        const escalated = due <= shift(day, -rule.waitDays);
        item(String(invoice.id), choose((member) => access(workspace, member, "invoices", "write"), escalated), "Review collection follow-up",
          `${labels.format(remaining / 100)} outstanding · Due ${due}${escalated ? " · Escalated" : ""}`,
          "collections?invoice=" + encodeURIComponent(invoice.id));
      }
      break;
    case "commitments": {
      const plan = forecast(workspace, day);
      for (const row of plan.lines) {
        if (row.source !== "obligation" || row.date > shift(day, rule.leadDays)) continue;
        const schedule = workspace.workflow?.obligations.find(({ id }) => id === row.id);
        if (!schedule || schedule.date < activationDay) continue;
        item(row.id + ":" + row.date, choose((member) => access(workspace, member, "accounts", "write")),
          "Review scheduled commitment", `${labels.format(-row.amount)} · Expected ${row.date}`, "cash-flow/forecast#scheduled");
      }
      break;
    }
    case "onboarding":
      for (const employee of members) {
        if (memberRole(employee.role) !== "employee" || !employee.joinedDate || employee.joinedDate < rule.activatedAt) continue;
        const id = String(employee.id);
        item(id + ":profile", employee, "Complete your workspace profile", "Check your profile and contact details.", "profile");
        item(id + ":policies", employee, "Review workspace policies", "Confirm expense and workplace procedures with your manager.");
        const done = workspace.automation?.items.filter((row) => row.assignee === id && row.template === "onboarding" && row.version === rule.version && row.done).length ?? 0;
        if (done >= 2) item(id + ":review", choose((member) => access(workspace, member, "team", "write"), false, "admin"),
          "Review completed onboarding", "Employee checklist is ready for review.", "team");
      }
      break;
    case "cash-risk": {
      const plan = forecast(workspace, day);
      const incomplete = plan.available === null || plan.undated.length > 0;
      if (incomplete || (plan.lowest !== null && plan.lowest < rule.threshold)) {
        item("alert", choose((member) => access(workspace, member, "accounts") && access(workspace, member, "invoices")),
          incomplete ? "Cash forecast needs source data" : "Projected cash below threshold",
          incomplete ? `Forecast ${plan.from}–${plan.to} · ${plan.available === null ? "Starting cash unavailable" : "Starting cash available"} · ${plan.undated.length} excluded records`
            : `${labels.format(plan.lowest!)} projected low through ${plan.to} · Threshold ${labels.format(rule.threshold)}`, "cash-flow/forecast");
      }
      break;
    }
    case "briefing": {
      const plan = forecast(workspace, day);
      const overdue = invoices.reduce((sum, row) => {
        const due = recordDay(row.dueDate);
        return sum + (due && due < day && row.status !== "Draft" ? Math.max(0, minor(row.amount) - paidMinor(row)) : 0);
      }, 0);
      const pending = expenses.filter((row) => row.status === "Pending").length;
      const failures = workspace.automation?.runs.filter((row) => row.status === "Failed").length ?? 0;
      item("latest", creator, "Owner daily briefing", `${day} · Cash ${plan.available === null ? "unavailable" : labels.format(plan.available)} · Scheduled ${labels.format(plan.upcoming)} · Overdue receivables ${labels.format(overdue / 100)} · ${pending} pending approvals · ${failures} automation failures`, "dashboard");
      break;
    }
    case "weekly-report": {
      const week = shift(day, -((new Date(day).getUTCDay() + 6) % 7));
      const id = `automation-cash-${week}`;
      report = { id, name: "Weekly recorded cash transactions", category: "Cash Flow", status: "Ready",
        from: shift(week, -7), to: shift(week, -1), generatedOn: day, format: "CSV", requestedBy: creator.id };
      const candidate = report;
      if (!access(workspace, creator, "reports", "write") || !canUseReport(workspace, creator, candidate, "write")) throw denied();
      item("latest", choose((member) => access(workspace, member, "reports") && canUseReport(workspace, member, candidate, "read")),
        "Weekly cash report available", `${report.from} to ${report.to}`, "report:" + id);
      break;
    }
  }
  return { rows, report };
}

export function automationInbox(workspace: Organization, member: Member, now = new Date()) {
  const state = workspace.automation;
  const inboxResource: Partial<Record<Template, ResourceKey>> = {
    expense: "expenses", collections: "invoices", commitments: "accounts", "cash-risk": "accounts", "weekly-report": "reports",
  };
  const projections = new Map<Template, Map<string, AutomationItem>>();
  return (state?.items ?? []).flatMap(row => {
    const rule = state?.rules.find(rule => rule.template === row.template && rule.version === row.version && rule.enabled);
    if (!rule || row.assignee !== String(member.id)) return [];
    const resource = inboxResource[row.template];
    if (resource && !access(workspace, member, resource)) return [];
    if (row.template !== "expense" && row.template !== "collections") return [row];
    let projected = projections.get(row.template);
    if (!projected) {
      try { projected = new Map(automationProjection(workspace, rule, now).rows.map(entry => [entry.id, entry])); }
      catch { projected = new Map(); }
      projections.set(row.template, projected);
    }
    const current = projected.get(row.id);
    return current?.assignee === String(member.id) ? [current] : [];
  });
}

export async function completeOnboardingItem(db: Database, workspace: Organization, member: Member, id: string) {
  const state = workspace.automation;
  const item = state?.items.find(row => row.id === id && row.assignee === String(member.id));
  if (!state || !item || item.template !== "onboarding" ||
    !state.rules.some(row => row.template === item.template && row.version === item.version && row.enabled)) throw missing();
  if (item.id.endsWith(":review") && !allowsResource(workspace, member, "team", resources.team, "write")) throw denied();
  if (!item.done) {
    item.done = true;
    enqueueAutomationChanges(workspace, new Set(["team"]));
    await writeAutomation(db, workspace, state);
  }
}

export async function writeAutomation(db: Database, workspace: Organization, state: AutomationState) {
  const result = await db.workspaces.updateOne({ _id: workspace._id, version: workspace.version },
    { $set: { automation: state, ...(workspace.aiAudit ? { aiAudit: workspace.aiAudit } : {}) }, $inc: { version: 1 } });
  if (!result.modifiedCount) throw conflict("Workspace changed. Refresh and try again.");
}

export async function saveAutomationRule(db: Database, workspace: Organization, member: Member,
  settings: z.output<typeof automationSettings>, actionId?: string) {
  if (memberRole(member.role) !== "owner") throw denied();
  for (const id of [settings.assignee, settings.fallback]) {
    if (id && !live(workspace, id)) throw bad("Select an active workspace member.");
  }
  const state = workspace.automation ?? empty();
  const current = state.rules.find((row) => row.template === settings.template);
  if (actionId && (current?.actionId === actionId || state.confirmedActions?.some((row) => row.id === actionId))) return;
  if (settings.version !== (current?.version ?? 0)) throw conflict("Rule changed. Reload before saving.");
  const now = new Date().toISOString();
  const rule: Rule = { ...settings, version: settings.version + 1, creator: String(member.id),
    activatedAt: current?.enabled && settings.enabled ? current.activatedAt : now, ...(actionId ? { actionId } : {}) };
  state.rules = [...state.rules.filter((row) => row.template !== settings.template), rule];
  if (actionId) state.confirmedActions = [...(state.confirmedActions ?? []).slice(-199), {
    id: actionId, actor: String(member.id), at: now, template: rule.template, version: rule.version, enabled: rule.enabled,
  }];
  for (const row of state.runs) {
    if (row.template !== settings.template || (row.status !== "Queued" && row.status !== "Running")) continue;
    row.status = "Cancelled";
    row.result = settings.enabled ? "Rule edited." : "Rule paused.";
    row.finishedAt = now;
    delete row.lease;
    delete row.leaseUntil;
  }
  await writeAutomation(db, workspace, state);
}

export async function runAutomations(db: Database, now = new Date()) {
  const at = now.toISOString();
  await db.db.collection<{ _id: string; at: string }>("workerHealth").updateOne(
    { _id: "automation" }, { $max: { at } }, { upsert: true });
  const candidates = db.workspaces.find({ "automation.rules.enabled": true });
  for await (const workspace of candidates) {
    const state = workspace.automation ?? empty();
    let changed = false;
    for (const rule of state.rules) {
      if (!rule.enabled) continue;
      const { day, hour, weekday } = localAutomationTime(now, rule.timezone);
      if (rule.lastScheduledDay === day || !rule.days.includes(weekday) || hour < rule.hour || hour >= rule.endHour ||
        state.runs.filter(active).length >= 100) continue;
      rule.lastScheduledDay = day;
      enqueue(state, rule, `${rule.template}:${rule.version}:schedule:${day}`, "schedule", at);
      changed = true;
    }
    const run = state.runs.find((row) => {
      if (row.status === "Running" ? (row.leaseUntil ?? "") > at : row.status !== "Queued" || row.dueAt > at) return false;
      const rule = state.rules.find((rule) => rule.template === row.template);
      if (!rule) return true;
      const { hour, weekday } = localAutomationTime(now, rule.timezone);
      return rule.days.includes(weekday) && hour >= rule.hour && hour < rule.endHour;
    });
    if (!run) {
      if (changed) await writeAutomation(db, workspace, state).catch((error) => { if (error.status !== 409) throw error; });
      continue;
    }
    const lease = randomUUID();
    Object.assign(run, { status: "Running", attempts: run.attempts + 1, lease,
      leaseUntil: new Date(now.getTime() + 60_000).toISOString() });
    const claimed = await db.workspaces.updateOne({ _id: workspace._id, version: workspace.version },
      { $set: { automation: state }, $inc: { version: 1 } });
    if (!claimed.modifiedCount) continue;
    const latest = await db.workspaces.findOne({ _id: workspace._id });
    const current = latest?.automation;
    const executing = current?.runs.find((row) => row.id === run.id && row.lease === lease && row.status === "Running");
    if (!latest || !current || !executing) continue;
    const rule = current.rules.find((row) => row.template === run.template && row.version === run.version && row.enabled);
    const finish = (status: Run["status"], result: string) => {
      executing.status = status;
      executing.result = result;
      executing.finishedAt = at;
      delete executing.lease;
      delete executing.leaseUntil;
    };
    let reportState: Organization["state"]["reports"];
    if (!rule) finish("Cancelled", "Rule was paused or edited.");
    else if (executing.attempts > 4) finish("Failed", "Lease recovery limit reached.");
    else {
      try {
        const projected = automationProjection(latest, executing.rule, now);
        const previous = current.items.filter((row) => row.template !== rule.template);
        current.items = [...previous, ...projected.rows.map((row) => ({
          ...row, done: current.items.some((old) => old.id === row.id && old.assignee === row.assignee && old.version === row.version && old.done),
        }))];
        if (projected.report) {
          const reports = latest.state.reports;
          const keep = (reports?.value ?? []).filter((row) => row.id !== projected.report!.id &&
            (!String(row.id).startsWith("automation-cash-") || (row.to ?? "") >= shift(at.slice(0, 10), -90)));
          if (keep.length < 5000) reportState = { version: (reports?.version ?? 0) + 1, value: [...keep, projected.report] };
          else finish("Failed", "Report storage limit reached.");
        }
        if (executing.status === "Running") finish("Succeeded", `${projected.rows.length} inbox items evaluated.`);
      } catch (error) {
        if (error && typeof error === "object" && "status" in error && error.status === 403) finish("Failed", "Rule creator no longer has permission.");
        else if (executing.attempts >= 4) finish("Failed", "Retry limit reached.");
        else {
          finish("Queued", "Temporary execution failure.");
          executing.dueAt = new Date(now.getTime() + 60_000 * 2 ** executing.attempts).toISOString();
        }
      }
    }
    await db.workspaces.updateOne({ _id: latest._id, version: latest.version },
      { $set: { automation: current, ...(reportState ? { "state.reports": reportState } : {}) }, $inc: { version: 1 } });
  }
}
