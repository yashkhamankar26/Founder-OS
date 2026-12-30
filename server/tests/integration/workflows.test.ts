import assert from "node:assert/strict";
import { test } from "node:test";
import { todayInWorkspace } from "../../src/common/utils/workspace-date.js";
import { shift } from "../../src/modules/workflows/financial-position.js";
import { runScheduledWork } from "../../src/jobs/worker.js";
import { createFixture } from "./fixtures.js";

const today = todayInWorkspace();
const day = (offset: number) => shift(today, offset);
const record = (row: number, ...values: string[]) => ({ row, values });

test("workspace setup, validated imports, collections and forecasts agree on the same records", async (t) => {
  const { register, db } = await createFixture(t);
  const owner = await register("owner@example.test", "Workflow Owner");
  const organization = "/workspaces/" + owner.session.workspaces[0].slug;
  const workflow = organization + "/workflows";
  const { api } = owner;
  const action = (input: unknown, status = 200) => api("POST", workflow + "/actions", input, status);
  const importRows = (phase: string, payload: unknown, status = 200) => api("POST", workflow + "/imports/" + phase, payload, status);
  const view = (query = "") => api("GET", workflow + query);

  assert.equal((await view()).plan.available, null);
  await action({ action: "setup", step: "preferences", confirmed: true });
  assert.equal((await view()).setup.confirmations.preferences, true);
  const customers = { type: "customers", rows: [
    record(2, "Example Agency", "Accounts", "billing@example.test"),
    record(3, "Invalid", "", "invalid email"), record(4, "example agency"),
  ] };
  const { rows } = await importRows("preview", customers);
  assert.deepEqual(rows.map((row: { ready: boolean }) => row.ready), [true, false, false]);
  assert.match(rows[2].duplicate, /Company/);
  await importRows("commit", customers, 409);
  const accepted = { ...customers, excluded: [3, 4] };
  const racing = await Promise.all([
    api.request("POST", workflow + "/imports/commit", accepted),
    api.request("POST", workflow + "/imports/commit", accepted),
  ]);
  assert.ok(racing.some((response) => response.status === 200));
  assert.ok(racing.every((response) => response.status === 200 || response.status === 409));
  assert.deepEqual(await importRows("commit", accepted), { count: 1, replayed: true });
  assert.equal((await api("GET", organization + "/records/customers")).value.length, 1);
  const invoiceRows = { type: "invoices", rows: [
    record(2, "INV-101", "example agency", day(-60), day(-5), "200.10", "50.10", day(-10)),
    record(3, "INV-102", "example agency", day(-40), day(3), "500"),
  ] };
  assert.equal((await importRows("commit", invoiceRows)).count, 2);
  assert.equal((await view("?cutoff=" + day(-11))).invoices.find((row: { id: string }) => row.id === "INV-101").outstanding, 200.1);
  assert.equal((await view()).invoices.find((row: { id: string }) => row.id === "INV-101").outstanding, 150);
  assert.equal((await api("GET", organization + "/records/transactions")).value.length, 0);
  const reports = [{ id: "ageing", name: "Ageing", category: "Receivables Ageing", status: "Ready", from: day(-2), to: today }];
  await api("PATCH", organization + "/state", { changes: [{ resource: "reports", version: 0, value: reports }] });
  const csv = await api.request("GET", organization + "/reports/ageing/download");
  assert.match(await csv.text(), /"INV-101".*"150"/);

  const bank = { id: "account", name: "Bank", balance: 200, kind: "Bank", status: "Active" };
  await api("PATCH", organization + "/state", { changes: [{ resource: "accounts", version: 0, value: { accounts: [bank], movements: [] } }] });
  assert.deepEqual((await view()).plan.missing, ["Bank"]);
  await action({ action: "opening-date", accountId: "account", date: day(-15) });
  await action({ action: "obligation", id: "rent", value: { label: "Rent", amount: 100, date: day(1), cadence: "Monthly" } });
  const base = (await view()).plan;
  assert.equal(base.available, 200);
  assert.equal(base.lowest, 250);
  await action({ action: "scenario", id: "late", value: {
    name: "Delayed collection", receipts: [{ invoiceId: "INV-102", date: day(45) }],
    spending: [{ label: "Deposit", amount: 50, date: day(2) }],
  } });
  const compared = await view();
  assert.equal(compared.plan.closing, base.closing);
  assert.equal(compared.scenarios[0].forecast.closing, base.closing - 550);
  await action({ action: "apply-date", id: "late", invoiceId: "INV-102" });
  assert.equal((await view()).plan.closing, base.closing - 500);

  const member = (await view()).members[0];
  await action({ action: "follow-up", invoiceId: "INV-101", assignee: member.id, next: today, promise: null, contact: "Called customer" });
  await runScheduledWork(db, async () => {});
  await runScheduledWork(db, async () => {});
  assert.equal((await api("GET", organization + "/notifications")).items.filter((item: { title: string }) => item.title === "Collection follow-up due").length, 1);
  const statement = { type: "bank", accountId: "account", rows: [record(2, today, "Invoice receipt", "150", "ref-101")] };
  assert.equal((await importRows("commit", statement)).count, 1);
  assert.equal((await view()).plan.available, 200);
  const bankEntryId = (await view()).bankEntries[0].id;
  const payment = { action: "payment", id: "payment", invoiceId: "INV-101", amount: 150, date: today, bankEntryId, note: "" };
  await action(payment);
  await action(payment);
  assert.equal((await view()).plan.available, 350);
  let invoice = (await view()).invoices.find((row: { id: string }) => row.id === "INV-101");
  assert.equal(invoice.outstanding, 0);
  assert.equal(invoice.follow.next, null);
  await action({ ...payment, id: "second" }, 400);
  await action({ action: "payment", id: "correction", invoiceId: "INV-101", amount: -30.25, date: today, accountId: "account", note: "Returned amount" });
  invoice = (await view()).invoices.find((row: { id: string }) => row.id === "INV-101");
  assert.equal(invoice.outstanding, 30.25);
  assert.equal(invoice.payments.length, 2);
  assert.equal((await view()).plan.available, 319.75);
  const beforeSchedule = (await view()).plan.closing;
  await action({ action: "obligation", id: "fee", value: { label: "Fee", amount: 10, date: today, cadence: "Once" } });
  assert.equal((await view()).plan.closing, beforeSchedule - 10);
  const ledger = await api("GET", organization + "/records/transactions");
  await api("PATCH", organization + "/state", { changes: [{ resource: "transactions", version: ledger.version, value: [{
    id: "fee-payment", date: today, description: "Paid fee", category: "Bank fees", method: "Bank", kind: "Expense",
    status: "Completed", amount: 10, accountId: "account",
  }, ...ledger.value] }] });
  await action({ action: "cover-obligation", id: "fee", occurrence: today, transactionId: "fee-payment" });
  assert.equal((await view()).plan.closing, beforeSchedule - 10);
  const report = await api.request("GET", workflow + "/ageing?cutoff=" + day(-11));
  assert.match(await report.text(), /"INV-101".*"200.1"/);
  await action({ action: "reminder", id: "unconfigured", invoiceId: "INV-101", subject: "Reminder", body: "Please review." }, 409);

  const { value: team, version } = await api("GET", organization + "/records/team");
  await api("PATCH", organization + "/state", { changes: [{ resource: "team", version, value: [...team,
    { id: "EMP-1", name: "Employee", email: "employee@example.test", role: "Employee", status: "Pending" },
    { id: "ADM-1", name: "Admin", email: "admin@example.test", role: "Admin", status: "Pending" },
  ] }] });
  const employee = await register("employee@example.test", "Employee");
  await employee.api("GET", workflow, undefined, 403);
  await employee.api("POST", workflow + "/imports/commit", accepted, 403);
  await employee.api("POST", workflow + "/actions", payment, 403);
  const admin = await register("admin@example.test", "Admin");
  await action({ action: "approval-limit", amount: 25 });
  const expense = { id: "claim", amount: 30, description: "Taxi", category: "Travel", method: "Cash", date: today, recurring: false, reimbursable: true, status: "Pending" };
  await employee.api("PATCH", organization + "/state", { changes: [{ resource: "expenses", version: 0, value: [expense] }] });
  const approval = { changes: [{ resource: "expenses", version: 1, value: [{ ...expense, status: "Approved" }] }] };
  await admin.api("PATCH", organization + "/state", approval, 403);
  await api("PATCH", organization + "/state", approval);
  const outsider = await register("outside@example.test", "Outsider");
  await outsider.api("GET", workflow, undefined, 404);
  await outsider.api("POST", workflow + "/imports/preview", customers, 404);
  await outsider.api("POST", workflow + "/actions", payment, 404);
});

test("reviewed reminders retain failed delivery and retry exactly once after the failure", async (t) => {
  let attempts = 0;
  const { register } = await createFixture(t, async (_email, subject, body) => {
    assert.equal(subject, "Reviewed subject");
    assert.match(body, /INV-101/);
    attempts++;
    if (attempts === 1) throw new Error("Fixture transport rejected message before delivery");
  });
  const { api, session } = await register("owner@example.test", "Reminder Owner");
  const path = "/workspaces/" + session.workspaces[0].slug + "/workflows";
  await api("POST", path + "/imports/commit", { type: "customers", rows: [record(2, "Company", "", "billing@example.test")] });
  await api("POST", path + "/imports/commit", { type: "invoices", rows: [record(2, "INV-101", "Company", day(-5), day(-2), "120")] });
  const preview = (await api("GET", path)).invoices[0];
  assert.equal(preview.email, "billing@example.test");
  assert.match(preview.template.body, /INV-101/);
  assert.equal(attempts, 0);
  const draft = { invoiceId: preview.id, subject: "Reviewed subject", body: preview.template.body };
  await api("POST", path + "/actions", { action: "reminder", id: "message", ...draft }, 409);
  const review = await api("POST", path + "/reminders/review", draft);
  const message = { action: "reminder", id: "message", ...draft, reviewToken: review.reviewToken };
  await api("POST", path + "/actions", message);
  await api("POST", path + "/actions", message);
  assert.equal((await api("GET", path)).invoices[0].reminders[0].status, "Failed");
  assert.equal(attempts, 1);
  await api("POST", path + "/actions", { action: "retry-reminder", id: message.id });
  await api("POST", path + "/actions", { action: "retry-reminder", id: message.id }, 409);
  assert.equal((await api("GET", path)).invoices[0].reminders[0].status, "Sent");
  assert.equal(attempts, 2);
});
