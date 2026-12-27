import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createFixture } from "./fixtures.ts";

test("employees can privately draft, submit, and download expenses with a 10 MB receipt", async (t) => {
  const { register } = await createFixture(t);
  const owner = await register("owner@example.test", "Workspace Owner");
  const { slug } = owner.session.workspaces[0];
  const root = `/workspaces/${slug}`;
  const submissionPath = root + "/expense-submissions";
  const draftPath = submissionPath + "/draft";
  const { value: team, version } = await owner.api("GET", root + "/records/team");
  const first = { id: "INV-1", name: "Claimant", email: "claimant@example.test", role: "Employee", status: "Pending" };
  const second = { ...first, id: "INV-2", name: "Coworker", email: "coworker@example.test" };
  await owner.api("PATCH", root + "/state", {
    changes: [{ resource: "team", version, value: [...team, first, second] }],
  });
  const employee = await register(first.email, first.name, slug);
  const coworker = await register(second.email, second.name, slug);
  const fields = { title: "", date: "2025-12-10", category: "Travel", amount: "", method: "UPI", project: "Customer onboarding", notes: "Offsite visit" };
  const submissionId = randomUUID();

  await owner.api("GET", draftPath, undefined, 403);
  assert.equal((await employee.api("GET", draftPath)).draft, null);
  await employee.api("POST", submissionPath, { fields, revision: null, submissionId }, 400);
  await employee.api("PATCH", draftPath, { fields, revision: null, receipt: { kind: "upload", name: "bad.pdf", data: "data:application/pdf;base64,QQ==" } }, 400);

  const bytes = Buffer.alloc(10 * 1024 * 1024, 0x20);
  bytes.write("%PDF-1.4");
  const saved = await employee.api("PATCH", draftPath, { fields, revision: null, receipt: { kind: "upload", name: "receipt.pdf", data: `data:application/pdf;base64,${bytes.toString("base64")}` } });
  assert.equal(saved.receipt.size, bytes.length);
  assert.deepEqual((await employee.api("GET", draftPath)).draft, saved);
  assert.equal((await coworker.api("GET", draftPath)).draft, null);
  assert.equal((await owner.api("GET", root + "/records/expenses")).value.length, 0);
  await employee.api("PATCH", draftPath, { fields, revision: null }, 409);

  const payload = { fields: { ...fields, title: "Client Meeting Travel", amount: "2500.50" }, revision: saved.revision, receipt: { kind: "draft" }, submissionId };
  const { id } = await employee.api("POST", submissionPath, payload, 201);
  assert.equal((await employee.api("POST", submissionPath, payload, 201)).id, id);
  assert.equal((await employee.api("GET", draftPath)).draft, null);
  const { value: expenses } = await owner.api("GET", root + "/records/expenses");
  assert.equal(expenses.length, 1);
  assert.equal(expenses[0].status, "Pending");
  assert.equal(expenses[0].submittedBy, first.name);
  assert.equal(expenses[0].project, fields.project);
  const inbox = await owner.api("GET", root + "/notifications");
  const item = inbox.items.find((notification: { title: string }) => notification.title === "Expense Approval Request");
  assert.ok(item?.actionNeeded);
  assert.equal(item.receipt.size, bytes.length);

  const receiptPath = `${root}/expenses/${id}/receipt`;
  await coworker.api("GET", receiptPath, undefined, 404);
  const receipt = await employee.api.request("GET", receiptPath);
  assert.equal(receipt.status, 200);
  assert.equal(receipt.headers.get("content-type"), "application/pdf");
  assert.match(receipt.headers.get("content-disposition") ?? "", /attachment.*receipt\.pdf/);
  assert.ok(Buffer.from(await receipt.arrayBuffer()).equals(bytes));
  await owner.api("POST", `${root}/notifications/${item.id}/review`, { status: "Approved" });
  assert.equal((await employee.api("GET", root + "/records/expenses")).value[0].status, "Approved");
  assert.equal((await employee.api("GET", root + "/expense-reimbursements")).claims[0].id, id);
  assert.deepEqual((await coworker.api("GET", root + "/expense-reimbursements")).claims, []);
  await owner.api("GET", root + "/expense-reimbursements", undefined, 403);
  const notifications = root + "/employee-notifications";
  const profilePath = root + "/employee-profile";
  assert.equal((await employee.api("GET", profilePath)).name, first.name);
  await employee.api("PATCH", profilePath, { phone: "+91 55555 01010", location: "Nagpur" });
  assert.equal((await employee.api("GET", profilePath)).location, "Nagpur");
  assert.notEqual((await coworker.api("GET", profilePath)).location, "Nagpur");
  await employee.api("PATCH", profilePath, { phone: "", location: "", role: "Owner" }, 400);
  await owner.api("GET", profilePath, undefined, 403);
  const feed = await employee.api("GET", notifications);
  assert.ok(feed.items.some((item: { kind: string }) => item.kind === "Approved"));
  assert.deepEqual((await coworker.api("GET", notifications)).items, []);
  await owner.api("GET", notifications, undefined, 403);
  const notificationId = feed.items[0].id;
  await employee.api("PATCH", notifications + "/read", { ids: [notificationId] });
  assert.equal((await employee.api("GET", notifications)).items[0].read, true);
  await employee.api("POST", `${root}/expenses/${id}/withdraw`, undefined, 409);
  const pending = await employee.api("POST", submissionPath, {
    ...payload, submissionId: randomUUID(), revision: null, receipt: undefined,
  }, 201);
  const withdrawal = `${root}/expenses/${pending.id}/withdraw`;
  await employee.api("PATCH", notifications + "/read", {});
  assert.ok((await employee.api("GET", notifications)).items.every((item: { read: boolean }) => item.read));
  await coworker.api("POST", withdrawal, undefined, 404);
  await employee.api("POST", withdrawal);
  assert.equal((await owner.api("GET", root + "/records/expenses")).value.length, 1);
});
