import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { businessTools } from "../../src/modules/ai/ai-tools.js";
import { todayInWorkspace } from "../../src/common/utils/workspace-date.js";
import { createFixture } from "./fixtures.js";

test("Gemini receives scoped directory and business facts from MongoDB", async t => {
  const { register, db } = await createFixture(t);
  const owner = await register("directory-owner@example.test", "Owner");
  const org = owner.session.workspaces[0].slug;
  const root = "/workspaces/" + org;
  const ai = root + "/ai";
  const team = await owner.api("GET", root + "/records/team");
  const email = "directory-hr@example.test";
  await owner.api("PATCH", root + "/state", { changes: [
    { resource: "team", version: team.version, value: [...team.value,
      { id: "HR", name: "Rohit", email, role: "HR Manager", status: "Pending", department: "HR" },
      { id: "WAIT", name: "Pending", email: "wait@example.test", role: "Employee", status: "Pending", department: "HR" }] },
    { resource: "customers", version: 0, value: [{ id: "C1", company: "ABC", contact: "", email: "", status: "Active", totalBilled: 0, outstanding: 0, paidInvoices: 0, overdueInvoices: 0 }] },
    { resource: "invoices", version: 0, value: [{ id: "I1", client: "ABC", amount: 100, status: "Pending", issueDate: "2020-01-01", dueDate: "2020-01-02" }] },
  ] });
  const hr = await register(email, "Rohit");
  const overview = await hr.api("GET", root + "/hr");
  await hr.api("POST", root + "/hr", { version: overview.version, change: { action: "record", entry: {
    day: todayInWorkspace(), employee: "HR", kind: "attendance", presence: "Absent", detail: "Private note",
  } } });
  await owner.api("PATCH", ai + "/settings", { enabled: true, monthlyRequests: 30 });
  const workspace = await db.workspaces.findOne({ _id: org });
  assert.ok(workspace);
  const member = workspace.members.find(row => row.id === "HR")!;
  const tools = businessTools();
  const ctx = { workspace, member };
  assert.equal(tools.get("get_employee_count")!.allowed({ workspace, member: { ...member, role: "Employee" } }), false);
  assert.equal(tools.get("get_employee_count")!.allowed({ workspace, member: { ...member, role: "Finance Manager" } }), false);
  assert.equal(tools.get("get_employee_count")!.allowed({ workspace, member: { ...member, role: "Admin" } }), true);
  assert.equal(tools.get("get_employee_count")!.allowed({ ...ctx, aiSettings: { ...((await owner.api("GET", ai + "/settings")).settings),
    tools: { data: false } } }), false);
  assert.deepEqual(tools.get("list_employees")!.run(ctx, { page: 0 }).data, { error: "Invalid tool arguments." });
  assert.deepEqual(tools.get("get_employee_count")!.run(ctx, { orgId: "other" }).data, { error: "Invalid tool arguments." });
  assert.equal(tools.has("get_project_count"), false);
  const fetchReal = globalThis.fetch;
  let call: { name: string; args: object };
  let fact: any;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (!String(url).includes("generativelanguage.googleapis.com")) return fetchReal(url, init);
    const request = JSON.parse(String(init.body));
    const response = request.contents.at(-1).parts[0].functionResponse;
    if (response) fact = response.response.result;
    else {
      const names = request.tools[0].functionDeclarations.map((item: { name: string }) => item.name);
      if (call.name !== "get_project_count") assert.ok(names.includes(call.name));
      assert.ok(!names.includes("get_project_count"));
    }
    const parts = response ? [{ text: "Result" }] : [{ functionCall: call }];
    return new Response("data: " + JSON.stringify({ candidates: [{ content: { role: "model", parts } }] }) + "\n\n");
  });
  const ask = async (user: typeof owner, prompt: string, name: string, args = {}) => {
    call = { name, args };
    fact = undefined;
    const chat = ai + "/chats/" + (await user.api("POST", ai + "/chats", {}))._id;
    const response = await user.api.request("POST", chat + "/ask", { prompt, consent: true });
    assert.match(await response.text(), /"message"/);
    assert.ok(fact);
    assert.doesNotMatch(JSON.stringify(fact), /Private note|@example.test/);
    return fact;
  };
  assert.equal((await ask(hr, "How many employees are in my company?", "get_employee_count")).total, workspace.members.length);
  const active = await ask(hr, "Show me all active employees.", "list_employees", { status: "Active", pageSize: 1, page: 2 });
  assert.equal(active.total, 2);
  assert.equal(active.rows.length, 1);
  assert.equal((await ask(hr, "How many employees are in each department?", "get_department_summary")).find((row: { department: string }) => row.department === "HR").total, 2);
  assert.ok((await ask(hr, "Show employees who joined this month.", "get_recent_joiners")).rows.some((row: { id: string }) => row.id === "HR"));
  assert.equal((await ask(hr, "Find Rohit in the employee directory.", "search_employees", { query: "Rohit" })).rows[0].id, "HR");
  assert.equal((await ask(hr, "Who is absent today?", "get_daily_attendance", { status: "Absent" })).rows[0].id, "HR");
  assert.equal((await ask(owner, "How many customers do we have?", "get_customer_count")).total, 1);
  assert.equal((await ask(owner, "Show all overdue invoices.", "get_overdue_invoices")).outstanding, 100);
  assert.equal((await ask(owner, "What is my current cash balance?", "get_cash_balance")).available, null);
  assert.deepEqual(await ask(owner, "How many projects are active?", "get_project_count"), { error: "Tool unavailable." });
  const empty = { ...workspace, members: [], state: {} };
  const emptyContext = { workspace: empty, member: workspace.members[0] };
  assert.equal((tools.get("get_employee_count")!.run(emptyContext, {}).data as { total: number }).total, 0);
  assert.equal((tools.get("get_customer_count")!.run(emptyContext, {}).data as { total: number }).total, 0);
  assert.deepEqual(tools.get("get_employee_details")!.run(ctx, { id: "other-workspace-id" }).data, { error: "Employee unavailable." });
});

test("Gemini customer proposal requires a single explicit confirmation", async t => {
  const { register, db } = await createFixture(t);
  const owner = await register("customer-owner@example.test", "Owner");
  const org = owner.session.workspaces[0].slug;
  const ai = "/workspaces/" + org + "/ai";
  await owner.api("PATCH", ai + "/settings", { enabled: true, monthlyRequests: 10 });
  const chat = ai + "/chats/" + (await owner.api("POST", ai + "/chats", {}))._id;
  const args = { company: "ABC", contact: "Asha", email: "asha@example.test" };
  let calls: { name: string; args: object }[] = [{ name: "create_customer", args }];
  let providerFailure = false;
  const fetchReal = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (!String(url).includes("generativelanguage.googleapis.com")) return fetchReal(url, init);
    if (providerFailure) return new Response("Unavailable", { status: 503 });
    const input = JSON.parse(String(init.body));
    const parts = input.contents.at(-1).parts[0].functionResponse ? [{ text: "Review the proposal." }] : calls.map(functionCall => ({ functionCall }));
    return new Response("data: " + JSON.stringify({ candidates: [{ content: { role: "model", parts } }] }) + "\n\n");
  });
  const response = await owner.api.request("POST", chat + "/ask", { prompt: "Create ABC", consent: true });
  const stream = await response.text();
  assert.match(stream, /"pending"/);
  const action = (await owner.api("GET", chat)).messages.at(-1).action;
  assert.equal((await db.workspaces.findOne({ _id: org }))?.state.customers?.value.length ?? 0, 0);
  const confirm = { actionId: action.id, operation: "confirm" };
  await owner.api("POST", chat + "/records", confirm);
  await owner.api("POST", chat + "/records", confirm, 409);
  const saved = await db.workspaces.findOne({ _id: org });
  assert.equal(saved?.state.customers?.value[0].company, "ABC");
  assert.equal(saved?.aiAudit?.length, 1);
  const ask = async () => {
    const result = await owner.api.request("POST", chat + "/ask", { prompt: "Prepare the records", consent: true });
    const text = await result.text();
    assert.match(text, /"message"/);
    return (await owner.api("GET", chat)).messages.at(-1).action;
  };
  assert.ok(!(await ask()));
  calls = [{ name: "create_customer", args: { company: "Missing fields" } }];
  assert.ok(!(await ask()));
  calls = [{ name: "update_customer", args: { id: action.recordId, contact: "New name" } }];
  const update = await ask();
  const records = chat + "/records";
  await owner.api("POST", records, { actionId: update.id, operation: "edit", args: { ...update.args, contact: "Edited" } });
  await owner.api("POST", records, { actionId: update.id, operation: "confirm" }, 404);
  const revised = (await owner.api("GET", chat)).messages.at(-1).action;
  await owner.api("POST", records, { actionId: revised.id, operation: "confirm" });
  assert.equal((await db.workspaces.findOne({ _id: org }))?.state.customers?.value[0].contact, "Edited");
  const cancel = await ask();
  await owner.api("POST", records, { actionId: cancel.id, operation: "cancel" });
  await owner.api("POST", records, { actionId: cancel.id, operation: "confirm" }, 409);
  calls = [{ name: "create_customer", args: { ...args, email: "new@example.test", company: "New customer" } },
    { name: "create_invoice", args: { amount: 25000, description: "Website", issueDate: "2026-12-01", dueDate: "2026-12-31" } }];
  const first = await ask();
  await owner.api("POST", records, { actionId: first.id, operation: "confirm" });
  const second = (await owner.api("GET", chat)).messages.at(-1).action.next;
  assert.equal(second.args.customerId, first.recordId);
  assert.equal((await db.workspaces.findOne({ _id: org }))?.state.invoices?.value.length ?? 0, 0);
  await owner.api("POST", records, { actionId: second.id, operation: "confirm" });
  const invoice = (await db.workspaces.findOne({ _id: org }))?.state.invoices?.value[0];
  assert.equal(invoice?.status, "Draft");
  assert.equal(invoice?.amount, 25000);
  assert.equal(invoice?.customerId, first.recordId);
  calls = [{ name: "archive_customer", args: { id: action.recordId } }];
  const archive = await ask();
  await db.db.collection<{ _id: string }>("founderAiChats").updateOne({ _id: chat.split("/").at(-1), "messages.action.id": archive.id },
    { $set: { "messages.$.action.expiresAt": new Date(0).toISOString() } });
  await owner.api("POST", records, { actionId: archive.id, operation: "confirm" }, 400);
  const revoked = await ask();
  await owner.api("PATCH", ai + "/settings", { enabled: false, monthlyRequests: 20 });
  await owner.api("POST", records, { actionId: revoked.id, operation: "confirm" }, 403);
  await owner.api("PATCH", ai + "/settings", { enabled: true, monthlyRequests: 20 });
  providerFailure = true;
  const failure = await owner.api.request("POST", chat + "/ask", { prompt: "Try again", consent: true });
  assert.match(await failure.text(), /AI_PROVIDER_UNAVAILABLE/);
  providerFailure = false;
  const failed = await ask();
  const fault = t.mock.method(db.workspaces, "replaceOne", async () => { throw new Error("Database unavailable"); });
  const write = await owner.api.request("POST", records, { actionId: failed.id, operation: "confirm" });
  fault.mock.restore();
  assert.equal(write.status, 500);
  assert.equal((await owner.api("GET", chat)).messages.at(-1).action.status, "failed");
  assert.equal((await db.workspaces.findOne({ _id: org }))?.state.customers?.value[0].status, "Active");
  const team = await owner.api("GET", "/workspaces/" + org + "/records/team");
  const email = "action-employee@example.test";
  await owner.api("PATCH", "/workspaces/" + org + "/state", { changes: [{ resource: "team", version: team.version,
    value: [...team.value, { id: "EMP", name: "Employee", email, role: "Employee", status: "Pending" }] }] });
  const employee = await register(email, "Employee");
  const employeeChat = ai + "/chats/" + (await employee.api("POST", ai + "/chats", {}))._id;
  calls = [{ name: "create_expense_draft", args: { title: "Cab", date: todayInWorkspace(), category: "Travel", method: "UPI", amount: "250" } }];
  for (const name of ["create_expense_draft", "submit_expense"]) {
    if (name === "submit_expense") calls = [{ name, args: {} }];
    const response = await employee.api.request("POST", employeeChat + "/ask", { prompt: name, consent: true });
    assert.match(await response.text(), /"pending"/);
    const proposed = (await employee.api("GET", employeeChat)).messages.at(-1).action;
    await employee.api("POST", employeeChat + "/records", { actionId: proposed.id, operation: "confirm" });
  }
  const expense = (await db.workspaces.findOne({ _id: org }))?.state.expenses?.value[0];
  assert.equal(expense?.status, "Pending");
  assert.equal(expense?.amount, 250);
});

test("Founder AI scopes history and deterministic tools to authorized workspace records", async (t) => {
  const { register, db } = await createFixture(t);
  const owner = await register("ai-owner@example.test", "AI Owner");
  const outsider = await register("ai-outsider@example.test", "Outsider");
  const org = owner.session.workspaces[0].slug;
  const root = "/workspaces/" + org;
  const ai = root + "/ai";
  await owner.api("POST", ai + "/chats", {}, 403);
  await outsider.api("PATCH", ai + "/settings", { enabled: true, monthlyRequests: 10 }, 404);
  await owner.api("PATCH", ai + "/settings", { enabled: true, monthlyRequests: 10 });
  const { _id } = await owner.api("POST", ai + "/chats", {});
  await outsider.api("GET", ai + "/chats/" + _id, undefined, 404);
  await owner.api("PATCH", ai + "/chats/" + _id, { title: "Owner notes" });
  assert.equal((await owner.api("GET", ai + "/chats/" + _id)).title, "Owner notes");

  const team = await owner.api("GET", root + "/records/team");
  const email = "ai-employee@example.test";
  await owner.api("PATCH", root + "/state", { changes: [{ resource: "team", version: team.version,
    value: [...team.value, { id: "AI-EMP", name: "AI Employee", email, role: "Employee", status: "Pending" }] }] });
  const employee = await register(email, "AI Employee");
  await employee.api("GET", ai + "/chats/" + _id, undefined, 404);
  await employee.api("PATCH", ai + "/settings", { enabled: false, monthlyRequests: 1 }, 403);
  await employee.api("GET", ai + "/settings", undefined, 403);
  const dashboard = await owner.api("GET", ai + "/settings");
  const policy = dashboard.settings;
  policy.roles.employee.enabled = false;
  policy.roles.owner.finance = false;
  policy.name = "Workspace Assistant";
  await owner.api("PATCH", ai + "/settings", policy);
  assert.equal((await employee.api("GET", ai)).enabled, false);
  await employee.api("POST", ai + "/chats", {}, 403);
  assert.equal((await owner.api("GET", ai)).name, policy.name);
  const snapshot = await owner.api("GET", ai + "/snapshot");
  assert.ok(!snapshot.some((result: { data: object }) => "inflow" in result.data));
  await owner.api("GET", ai + "/chats/" + _id, undefined, 404);
  await owner.api("PATCH", ai + "/settings", { ...dashboard.defaults, enabled: true, monthlyRequests: 10 });
  await employee.api("POST", ai + "/receipt", { consent: true, data: "data:image/png;base64,SGVsbG8=" }, 400);
  const workspace = await db.workspaces.findOne({ _id: org });
  assert.ok(workspace);
  const member = workspace.members.find((row) => row.email === email);
  assert.ok(member);
  const tools = businessTools();
  assert.equal(tools.get("create_customer")!.allowed({ workspace, member, aiSettings: { ...dashboard.defaults, enabled: true } }), false);
  assert.throws(() => tools.get("get_financial_summary")!.run({ workspace, member }, {}), { status: 403 });
  const actor = workspace.members.find((row) => row.role === "Owner")!;
  const context = { workspace, member: actor };
  assert.deepEqual(tools.get("get_financial_summary")!.run(context, { organizationId: "other" }).data, { error: "Invalid tool arguments." });
  const today = todayInWorkspace();
  workspace.state.transactions = { version: 1, value: [
    { id: "in", kind: "Income", status: "Completed", date: today, amount: 12.25, description: "test", category: "", method: "" },
    { id: "out", kind: "Expense", status: "Completed", date: today, amount: 2.15, description: "test", category: "", method: "" },
  ] };
  const cash = tools.get("get_financial_summary")!.run(context, { days: 1 }).data as { net: number };
  assert.equal(cash.net, 10.1);

  const action = randomUUID();
  const expired = randomUUID();
  const settings = { template: "collections", enabled: false, version: 0, timezone: "Asia/Kolkata", hour: 9, endHour: 18,
    days: [1, 2, 3, 4, 5], leadDays: 7, waitDays: 5, threshold: 0 };
  await db.db.collection<{ _id: string }>("founderAiChats").updateOne({ _id }, { $set: { messages: [
    { role: "model", text: "Preview", proposal: { id: expired, expiresAt: new Date(0).toISOString(), settings } },
    { role: "model", text: "Preview", proposal: { id: action, expiresAt: new Date(Date.now() + 60_000).toISOString(), settings } },
  ] } });
  const actions = ai + "/chats/" + _id + "/actions";
  await owner.api("POST", actions, { actionId: expired, confirm: true }, 400);
  await employee.api("POST", actions, { actionId: action, confirm: true }, 403);
  await owner.api("POST", actions, { actionId: action, confirm: true });
  await owner.api("POST", actions, { actionId: action, confirm: true }, 404);
  const saved = await db.workspaces.findOne({ _id: org });
  assert.equal(saved?.automation?.confirmedActions?.length, 1);
  assert.equal(saved?.automation?.rules[0].enabled, false);
});
