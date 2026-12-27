import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { todayInWorkspace } from "../../src/common/utils/workspace-date.ts";
import { runScheduledWork } from "../../src/jobs/worker.ts";
import { createFixture } from "./fixtures.ts";

test("custom roles are persistent, assignable, and enforced across workspace data and actions", async (t) => {
  const { db, register, mailTo } = await createFixture(t);
  const owner = await register("owner@example.test", "Workspace Owner");
  const { slug, name } = owner.session.workspaces[0];
  const root = `/workspaces/${slug}`;
  type Client = typeof owner.api;
  const state = (api: Client = owner.api) => api("GET", root + "/state");
  const patch = (api: Client, changes: unknown[], status = 200) => api("PATCH", root + "/state", { changes }, status);
  const change = (resource: string, value: unknown, version: number) => ({ resource, version, value });
  const analyst = { id: randomUUID(), name: "Finance Analyst", description: "Prepare transaction reports", access: { finances: "limited", reports: "full" } };
  const coordinator = { id: randomUUID(), name: "Team Coordinator", description: "Invite employees", access: { team: "full" } };
  const original = await state();
  assert.ok(original.roleCatalog.some((entry: { id: string }) => entry.id === "finance_viewer"));
  await patch(owner.api, [change("roles", [{ ...analyst, name: "accountant" }], 0)], 400);
  await patch(owner.api, [change("roles", [analyst, coordinator, { ...coordinator, name: "Other" }], 0)], 400);

  const invitation = (id: string, email: string, assignment: string) => ({
    id, email, name: id, role: assignment, status: "Pending",
  });
  const records = await patch(owner.api, [
    change("team", [
      ...original.state.team.value,
      invitation("Analyst", "analyst@example.test", analyst.id),
      invitation("Coordinator", "coordinator@example.test", coordinator.name),
      invitation("Admin", "admin@example.test", "Admin"),
    ], original.state.team.version),
    change("roles", [analyst, coordinator], 0),
    change("reports", [{ id: "workspace-report", name: "Workspace Team", category: "Team", status: "Ready" }], 0),
  ]);
  assert.deepEqual(records.state.roles.value, [analyst, coordinator]);
  assert.ok(records.roleCatalog.some((entry: { id: string; assignable: boolean }) => entry.id === analyst.id && entry.assignable));
  assert.equal(records.state.team.value.find((member: { id: string }) => member.id === "Analyst").role, analyst.name);
  const [mail] = await mailTo("analyst@example.test", `Invitation to ${name}`);
  assert.match(mail, /as Finance Analyst/);
  assert.ok(!mail.includes(analyst.id));

  const user = await register("analyst@example.test", "Analyst", slug);
  const teamUser = await register("coordinator@example.test", "Coordinator", slug);
  const admin = await register("admin@example.test", "Admin", slug);
  assert.equal(user.session.workspaces[0].role, "custom");
  assert.equal(user.session.workspaces[0].roleName, analyst.name);
  assert.deepEqual(user.session.workspaces[0].permissions, analyst.access);
  const view = await state(user.api);
  assert.ok(view.state.transactions);
  assert.ok(view.state.accounts);
  assert.deepEqual(view.state.reports.value, []);
  for (const key of ["roles", "expenses", "invoices", "team", "settings"]) assert.equal(view.state[key], undefined);
  await user.api("GET", root + "/accounts");
  await user.api("GET", root + "/records/expenses", undefined, 403);
  await user.api("GET", root + "/expenses/unknown/receipt", undefined, 403);
  await user.api("POST", root + "/transfers", {}, 403);
  await user.api("POST", root + "/invoices/unknown/reminder", {}, 403);
  await user.api("GET", root + "/reports/workspace-report/download", undefined, 403);
  await user.api("GET", root + "/notifications", undefined, 403);
  await patch(user.api, [change("roles", [], 1)], 403);
  await patch(user.api, [change("transactions", [], 0)], 403);
  const report = { id: "analyst-report", name: "Transaction History", category: "Transactions", status: "Ready" };
  const afterReport = await patch(user.api, [change("reports", [report], view.state.reports.version)]);
  assert.equal(afterReport.state.reports.value.length, 1);
  const csv = await user.api.request("GET", root + "/reports/analyst-report/download");
  assert.equal(csv.status, 200);
  assert.match(await csv.text(), /"Date","Description","Reference"/);
  await patch(user.api, [change("reports", [...afterReport.state.reports.value, { ...report, id: "restricted-report", category: "Team" }], afterReport.state.reports.version)], 403);
  assert.equal((await state()).state.reports.value.length, 2);

  const directory = await state(teamUser.api);
  assert.equal(directory.state.roles, undefined);
  assert.deepEqual(directory.roleCatalog.filter((entry: { assignable: boolean }) => entry.assignable).map((entry: { id: string }) => entry.id), ["employee"]);
  const team = directory.state.team;
  await patch(teamUser.api, [change("team", [...team.value, invitation("Elevated", "elevated@example.test", "Finance Manager")], team.version)], 403);
  await patch(teamUser.api, [change("team", team.value.map((member: { id: string }) => member.id === "Analyst" ? { ...member, role: "Employee" } : member), team.version)], 403);
  await patch(teamUser.api, [change("team", [...team.value, invitation("Employee", "employee@example.test", "Employee")], team.version)]);
  const adminView = await state(admin.api);
  assert.ok(adminView.roleCatalog.some((entry: { id: string; assignable: boolean }) => entry.id === analyst.id && !entry.assignable));
  await patch(admin.api, [change("roles", [], 1)], 403);

  const financeEditor = { ...analyst, access: { finances: "full", settings: "limited" } };
  const ledger = { accounts: [
    { id: "cash", name: "Cash", balance: 1000, kind: "Bank", status: "Active" },
    { id: "reserve", name: "Reserve", balance: 0, kind: "Bank", status: "Active" },
  ], movements: [] };
  await patch(owner.api, [change("roles", [financeEditor, coordinator], 1), change("accounts", ledger, 0)]);
  const writable = await state(user.api);
  assert.ok(writable.state.settings);
  await patch(user.api, [change("settings", { ...writable.state.settings.value, company: "Changed" }, writable.state.settings.version)], 403);
  const transaction = { id: "tx", date: todayInWorkspace(), description: "Cash receipt", amount: 55, status: "Completed", kind: "Income", category: "Sales", method: "UPI" };
  await patch(user.api, [change("transactions", [transaction], writable.state.transactions.version)]);
  const tomorrow = new Date(Date.now() + 86_400_000);
  assert.deepEqual(await user.api("POST", root + "/transfers", {
    id: "future", fromId: "cash", toId: "reserve", amount: 40, date: todayInWorkspace(tomorrow), schedule: true,
  }), { scheduled: true });

  const renamed = { ...analyst, name: "Transaction Reporter", access: { reports: "limited" } };
  const teamBeforeRename = (await state()).state.team;
  await patch(owner.api, [
    change("roles", [renamed, coordinator], 2),
    change("team", teamBeforeRename.value.map((member: { id: string }) => member.id === "Analyst" ? { ...member, department: "Finance" } : member), teamBeforeRename.version),
  ]);
  await patch(owner.api, [change("roles", [renamed, coordinator], 2)], 409);
  await patch(owner.api, [change("roles", [coordinator], 3)], 409);
  assert.equal((await state()).state.team.value.find((member: { id: string }) => member.id === "Analyst").role, renamed.name);
  assert.equal((await state(user.api)).state.transactions, undefined);
  await user.api("GET", root + "/accounts", undefined, 403);
  await user.api("GET", root + "/reports/analyst-report/download", undefined, 403);
  await runScheduledWork(db, async () => {}, tomorrow);
  assert.equal((await state()).state.scheduledTransfers.value[0].status, "Failed");
});
