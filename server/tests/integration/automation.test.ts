import assert from "node:assert/strict";
import { test } from "node:test";
import { localAutomationTime, runAutomations } from "../../src/modules/workflows/automation.service.js";
import { createFixture } from "./fixtures.js";

const utc = "UTC";
const everyDay = [0, 1, 2, 3, 4, 5, 6];
const config = {
  template: "collections", version: 0, enabled: true, timezone: utc, hour: 0, endHour: 24,
  days: everyDay, threshold: 0, leadDays: 7, waitDays: 5,
};

test("automation local dates and hours follow the configured timezone", () => {
  const date = new Date("2026-12-20T19:45:00.000Z");
  assert.deepEqual(localAutomationTime(date, "Asia/Kolkata"), { day: "2026-12-21", hour: 1, weekday: 1 });
  assert.deepEqual(localAutomationTime(date, utc), { day: "2026-12-20", hour: 19, weekday: 0 });
});

test("collection automation contains its outbox, lease recovery and inbox within the workspace", async (t) => {
  const { register, db } = await createFixture(t);
  const owner = await register("automation-owner@example.test", "Automation Owner");
  const outsider = await register("automation-other@example.test", "Other Owner");
  const slug = owner.session.workspaces[0].slug;
  const root = "/workspaces/" + slug;
  const endpoint = root + "/automations";
  const day = new Date().toISOString().slice(0, 10);
  const invoice = { id: "INV-AUTO", client: "Test customer", issueDate: day, dueDate: day, amount: 200.25, status: "Pending" };
  const patchInvoice = (version: number, value: object) => owner.api("PATCH", root + "/state", {
    changes: [{ resource: "invoices", version, value: [value] }],
  });

  await outsider.api("POST", endpoint + "/rules", config, 404);
  await owner.api("POST", endpoint + "/preview", config);
  assert.equal((await db.workspaces.findOne({ _id: slug }))?.automation, undefined);
  await owner.api("POST", endpoint + "/rules", config);
  await patchInvoice(0, invoice);
  const queued = (await db.workspaces.findOne({ _id: slug }))?.automation?.runs;
  assert.equal(queued?.length, 1);
  assert.equal(queued?.[0].trigger, "business-change");
  await patchInvoice(1, { ...invoice, client: "Updated customer" });
  assert.equal((await owner.api("GET", endpoint)).runs.filter((row: { status: string }) => row.status === "Queued").length, 1);

  const now = new Date();
  const expired = new Date(now.getTime() - 5000).toISOString();
  await db.workspaces.updateOne({ _id: slug }, {
    $set: { "automation.runs.0.status": "Running", "automation.runs.0.lease": "abandoned", "automation.runs.0.leaseUntil": expired, "automation.runs.0.attempts": 1 },
  });
  await runAutomations(db, now);
  await Promise.all([runAutomations(db, now), runAutomations(db, now)]);
  let view = await owner.api("GET", endpoint);
  assert.equal(view.items.length, 1);
  assert.equal(view.runs.find((row: { id: string }) => row.id === queued?.[0].id).attempts, 2);
  assert.ok(view.workerAt);
  assert.match(view.items[0].detail, /200.25/);

  await patchInvoice(2, { ...invoice, status: "Paid", paidAmount: 200.25 });
  assert.deepEqual((await owner.api("GET", endpoint)).items, []);
  await owner.api("POST", endpoint + "/rules", { ...config, version: 1, enabled: false });
  await runAutomations(db, now);
  view = await owner.api("GET", endpoint);
  assert.ok(view.runs.some((row: { status: string }) => row.status === "Cancelled"));
  assert.equal(view.rules[0].enabled, false);
  assert.deepEqual(view.items, []);
  const reportNow = new Date();
  await owner.api("POST", endpoint + "/rules", { ...config, template: "weekly-report", days: [reportNow.getUTCDay()] });
  await runAutomations(db, new Date());
  view = await owner.api("GET", endpoint);
  const report = view.items.find((row: { template: string }) => row.template === "weekly-report");
  assert.match(report.link, /^report:automation-cash-/);
  const download = root + "/reports/" + report.link.slice(7) + "/download";
  const csv = await owner.api.request("GET", download);
  assert.equal(csv.status, 200);
  assert.match(await csv.text(), /"Date","Description","Reference"/);
  assert.equal((await outsider.api.request("GET", download)).status, 404);
});

test("accepting an invitation queues a private checklist and completion assigns reviewer work", async (t) => {
  const { register, db } = await createFixture(t);
  const owner = await register("onboarding-owner@example.test", "Onboarding Owner");
  const root = "/workspaces/" + owner.session.workspaces[0].slug;
  const endpoint = root + "/automations";
  await owner.api("POST", endpoint + "/rules", { ...config, template: "onboarding" });
  const { value, version } = await owner.api("GET", root + "/records/team");
  const email = "new-employee@example.test";
  await owner.api("PATCH", root + "/state", { changes: [{ resource: "team", version,
    value: [...value, { id: "INV-EMP", name: "New Employee", email, role: "Employee", status: "Pending" }] }] });
  const employee = await register(email, "New Employee");
  await employee.api("POST", endpoint + "/rules", config, 403);
  await runAutomations(db);
  const result = await employee.api("GET", endpoint);
  assert.equal(result.owner, false);
  assert.equal(result.rules, undefined);
  assert.equal(result.items.length, 2);
  await owner.api("POST", endpoint + "/items/" + encodeURIComponent(result.items[0].id) + "/complete", {}, 404);
  for (const item of result.items) await employee.api("POST", endpoint + "/items/" + encodeURIComponent(item.id) + "/complete", {});
  await runAutomations(db);
  assert.equal((await owner.api("GET", endpoint)).items[0].title, "Review completed onboarding");
  assert.ok((await employee.api("GET", endpoint)).items.every((item: { done?: boolean }) => item.done));
});
