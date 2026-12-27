import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { todayInWorkspace } from "../../src/common/utils/workspace-date.ts";
import { createFixture } from "./fixtures.ts";

test("employees can submit claims and managers can approve them", async (t) => {
  const { register } = await createFixture(t);
  const owner = await register("owner@example.test", "Expense Owner");
  const organization = "/organizations/" + owner.session.workspaces[0].slug;
  const { value: team, version } = await owner.api("GET", organization + "/records/team");
  const email = "employee@example.test";
  await owner.api("PATCH", organization + "/state", {
    changes: [{ resource: "team", version, value: [...team, { id: "INV-1", name: "Employee", email, role: "Employee", status: "Pending" }] }],
  });
  const employee = await register(email, "Employee");
  const expense = {
    id: "EXP-1", amount: 12.5, description: "Taxi", category: "Travel", method: "Card",
    date: "2026-12-12", recurring: false, reimbursable: true, status: "Pending",
  };
  await employee.api("PATCH", organization + "/state", { changes: [{ resource: "expenses", version: 0, value: [expense] }] });
  const { value: [submitted] } = await owner.api("GET", organization + "/records/expenses");
  const { reviews, ...submittedExpense } = submitted;
  assert.deepEqual(reviews, []);
  const approved = { ...submittedExpense, status: "Approved" };
  const approval = { changes: [{ resource: "expenses", version: 1, value: [approved] }] };
  await employee.api("PATCH", organization + "/state", approval, 403);
  const update = await owner.api("PATCH", organization + "/state", approval);
  const [review] = update.state.expenses.value[0].reviews;
  assert.deepEqual(review, { memberId: team[0].id, status: "Approved", amount: 12.5, at: review.at });
  assert.ok(Number.isFinite(Date.parse(review.at)));
  const reloaded = await owner.api("GET", organization + "/records/expenses");
  assert.deepEqual(reloaded.value[0].reviews, [review]);
  assert.ok(Number.isFinite(Date.parse(submittedExpense.submittedAt)));
  const employeeApproval = { ...approved, reviewedAt: review.at };
  assert.deepEqual(await employee.api("GET", organization + "/records/expenses"), { value: [employeeApproval], version: 2 });

  const recordPayment = { changes: [{ resource: "expenses", version: 2, value: [{ ...approved, recordReimbursement: true }] }] };
  await employee.api("PATCH", organization + "/state", recordPayment, 403);
  const payment = await owner.api("PATCH", organization + "/state", recordPayment);
  const paid = payment.state.expenses.value[0].reimbursement;
  assert.equal(paid.amount, 12.5);
  assert.ok(Date.parse(paid.paidAt) >= Date.parse(review.at));
  assert.deepEqual(await employee.api("GET", organization + "/records/expenses"), {
    value: [{ ...employeeApproval, reimbursement: paid }], version: 3,
  });

  const retry = await owner.api("PATCH", organization + "/state", {
    changes: [{ resource: "expenses", version: 3, value: [{ ...approved, recordReimbursement: true }] }],
  });
  assert.deepEqual(retry.state.expenses.value[0].reimbursement, paid);
});

test("recording an expense payment updates the ledger once and reduces the forecast balance", async (t) => {
  const { register } = await createFixture(t);
  const owner = await register("payout-owner@example.test", "Payment Owner");
  const outsider = await register("outsider@example.test", "Another Owner");
  const root = "/workspaces/" + owner.session.workspaces[0].slug;
  const endpoint = root + "/workflows/actions";
  const date = todayInWorkspace();
  await owner.api("PATCH", root + "/state", { changes: [
    { resource: "accounts", version: 0, value: { accounts: [{ id: "bank", name: "Bank", balance: 100, kind: "Bank", status: "Active" }], movements: [] } },
    { resource: "expenses", version: 0, value: [{ id: "EXP-PAY", description: "Taxi", category: "Travel", method: "Bank", amount: 12.5, date, status: "Approved", recurring: false, reimbursable: true }] },
  ] });
  await owner.api("POST", endpoint, { action: "opening-date", accountId: "bank", date });
  const payment = { action: "expense-payment", id: randomUUID(), expenseId: "EXP-PAY", amount: 5.25, date, accountId: "bank", reference: "TAXI-1" };
  const before = await owner.api("GET", root + "/workflows");
  assert.equal(before.plan.undated[0].amount, -12.5);
  const denied = await outsider.api.request("POST", endpoint, payment);
  assert.ok([403, 404].includes(denied.status));
  await owner.api("POST", endpoint, payment);
  await owner.api("POST", endpoint, payment);
  await owner.api("POST", endpoint, { ...payment, id: randomUUID() }, 409);
  await owner.api("POST", endpoint, { ...payment, id: randomUUID(), amount: 7.26, reference: "TAXI-2" }, 400);
  const partial = await owner.api("GET", root + "/workflows");
  assert.equal(partial.plan.undated[0].amount, -7.25);
  assert.equal(partial.expenseActions[0].amount, 7.25);
  assert.equal(partial.accounts[0].balance, 94.75);
  await owner.api("POST", endpoint, { action: "obligation", id: "taxi-payout",
    value: { label: "Taxi", amount: 12.5, date, cadence: "Once", expenseId: "EXP-PAY" } });
  const scheduled = await owner.api("GET", root + "/workflows");
  assert.deepEqual(scheduled.plan.undated, []);
  assert.deepEqual(scheduled.plan.lines.map((row: { amount: number }) => row.amount), [-7.25]);
  await owner.api("POST", endpoint, { ...payment, id: randomUUID(), amount: 7.25, reference: "TAXI-2" });
  const finished = await owner.api("GET", root + "/workflows");
  assert.deepEqual(finished.plan.undated, []);
  assert.deepEqual(finished.plan.lines, []);
  assert.deepEqual(finished.expenseActions, []);
  assert.equal(finished.accounts[0].balance, 87.5);
  assert.equal((await owner.api("GET", root + "/records/transactions")).value.length, 2);
});
