import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture } from "./fixtures.ts";

test("the owner inbox is scoped, saves reads, and reviews expenses once", async (t) => {
  const { register } = await createFixture(t);
  const owner = await register("owner@example.test", "Workspace Owner");
  const root = `/workspaces/${owner.session.workspaces[0].slug}`;
  const inboxPath = root + "/notifications";
  const { value: team, version } = await owner.api("GET", root + "/records/team");
  await owner.api("PATCH", root + "/state", {
    changes: [{
      resource: "team", version,
      value: [...team, { id: "INV-1", name: "Staff Member", email: "staff@example.test", role: "Employee", status: "Pending" }],
    }],
  });
  const employee = await register("staff@example.test", "Staff Member", owner.session.workspaces[0].slug);
  await employee.api("GET", inboxPath, undefined, 403);

  const expense = {
    id: "EXP-1", amount: 12500, description: "Hosting", category: "Software",
    method: "Card", date: "2026-12-14", recurring: false, reimbursable: true, status: "Pending",
    receiptName: "receipt.pdf", receiptDataUrl: "data:application/pdf;base64,JVBERi0xLjQ=",
  };
  await employee.api("PATCH", root + "/state", {
    changes: [{ resource: "expenses", version: 0, value: [expense, { ...expense, id: "EXP-2", description: "Taxi" }] }],
  });
  await owner.api("PATCH", root + "/state", {
    changes: [{ resource: "invoices", version: 0, value: [{ id: "INV-2", client: "Company", amount: 900, paidAmount: 100, status: "Pending", dueDate: "Jan 1, 2020" }] }],
  });

  const feed = await owner.api("GET", inboxPath);
  assert.equal(feed.unreadCount, 4);
  const approval = feed.items.find((item: { description: string }) => item.description.endsWith("for Hosting."));
  const decline = feed.items.find((item: { description: string }) => item.description.endsWith("for Taxi."));
  assert.ok(approval.actionNeeded && decline.actionNeeded);
  assert.equal(approval.receipt.name, "receipt.pdf");
  assert.ok(feed.items.some(({ kind }: { kind: string }) => kind === "invoice"));
  assert.ok(feed.items.some(({ kind }: { kind: string }) => kind === "team"));

  const receiptPath = `${inboxPath}/${approval.id}/receipt`;
  const receipt = await owner.api.request("GET", receiptPath);
  assert.equal(receipt.status, 200);
  assert.match(receipt.headers.get("content-disposition") || "", /attachment.*receipt\.pdf/);
  assert.equal(await receipt.text(), "%PDF-1.4");
  await employee.api("GET", receiptPath, undefined, 403);

  const unrelated = await register("other@example.test", "Other Owner");
  await unrelated.api("GET", inboxPath, undefined, 404);
  const marked = await owner.api("PATCH", inboxPath + "/read", { ids: [approval.id] });
  assert.equal(marked.unreadCount, 3);
  assert.equal((await owner.api("GET", inboxPath)).unreadCount, 3);

  const reviewPath = `${inboxPath}/${approval.id}/review`;
  await employee.api("POST", reviewPath, { status: "Approved" }, 403);
  const reviewed = await owner.api("POST", reviewPath, { status: "Approved" });
  assert.equal(reviewed.items.find(({ id }: { id: string }) => id === approval.id).decision, "Approved");
  await owner.api("POST", reviewPath, { status: "Approved" }, 409);
  const declinePath = `${inboxPath}/${decline.id}/review`;
  await owner.api("POST", declinePath, { status: "Rejected", reason: " " }, 400);
  await owner.api("POST", declinePath, { status: "Rejected", reason: "Duplicate claim" });

  const { value: expenses } = await owner.api("GET", root + "/records/expenses");
  assert.equal(expenses[0].reviews.length, 1);
  assert.equal(expenses[1].status, "Rejected");
  assert.match(expenses[1].approvalTrail[0].event, /Duplicate claim/);
  await owner.api("PATCH", inboxPath + "/read", {});
  assert.equal((await owner.api("GET", inboxPath)).unreadCount, 0);
});
