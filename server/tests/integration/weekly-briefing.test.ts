import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture } from "./fixtures.ts";

test("the owner workspace snapshot summarizes the last seven days of completed transactions", async (t) => {
  const { register } = await createFixture(t);
  const owner = await register("owner@example.test", "Workspace Owner");
  const { slug } = owner.session.workspaces[0];
  const statePath = `/workspaces/${slug}/state`;
  const initial = await owner.api("GET", statePath);
  const { from, to } = initial.weeklyBriefing;
  assert.equal(Date.parse(to) - Date.parse(from), 6 * 86_400_000);
  assert.deepEqual(initial.weeklyBriefing, { from, to, revenue: 0, expenses: 0, recommendation: null });

  const income = { description: "Payment received", category: "Sales", method: "UPI", kind: "Income", status: "Completed" };
  const yesterday = new Date(Date.parse(to) - 86_400_000);
  const displayDate = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC", year: "numeric", month: "short", day: "numeric",
  }).format(yesterday);
  const transactions = [
    { ...income, id: "first-day", date: new Date(`${from}T00:00:00+05:30`).toISOString(), amount: 850_000.10 },
    { ...income, id: "last-day", date: to, amount: 0.20 },
    { ...income, id: "expense", date: displayDate, kind: "Expense", amount: -1_050_000 },
    { ...income, id: "too-old", date: new Date(Date.parse(from) - 86_400_000).toISOString(), amount: 100 },
    { ...income, id: "pending", date: to, status: "Pending", amount: 100 },
    { ...income, id: "failed", date: to, status: "Failed", amount: 100 },
    { ...income, id: "future", date: new Date(Date.parse(to) + 86_400_000).toISOString(), amount: 100 },
    { ...income, id: "invalid-date", date: "unknown", amount: 100 },
  ];
  const invoice = { id: "invoice", client: "Customer", amount: 500, paidAmount: 100, status: "Pending", dueDate: displayDate };
  const updated = await owner.api("PATCH", statePath, {
    changes: [
      { resource: "transactions", version: initial.state.transactions.version, value: transactions },
      { resource: "invoices", version: initial.state.invoices.version, value: [invoice] },
    ],
  });
  const expected = { from, to, revenue: 850_000.30, expenses: 1_050_000, recommendation: "Prioritize collections." };
  assert.deepEqual(updated.weeklyBriefing, expected);
  assert.deepEqual((await owner.api("GET", statePath)).weeklyBriefing, expected);

  const settled = await owner.api("PATCH", statePath, {
    changes: [
      { resource: "invoices", version: updated.state.invoices.version, value: [{ ...invoice, paidAmount: 500, status: "Paid" }] },
      { resource: "team", version: updated.state.team.version, value: [
        ...updated.state.team.value,
        { id: "employee", name: "Staff Member", email: "staff@example.test", role: "Employee", status: "Pending" },
      ] },
    ],
  });
  assert.deepEqual(settled.weeklyBriefing, { ...expected, recommendation: "Review spending." });

  const employee = await register("staff@example.test", "Staff Member", slug);
  assert.equal(Object.hasOwn(await employee.api("GET", statePath), "weeklyBriefing"), false);
});
