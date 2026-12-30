import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture } from "./fixtures.js";

test("invoice payments cannot exceed the invoice amount", async (t) => {
  const { register } = await createFixture(t);
  const { api, session } = await register(
    "owner@example.test",
    "Invoice Owner",
  );
  const organization = "/organizations/" + session.workspaces[0].slug;
  const invoice = {
    id: "INV-1",
    client: "Fixture Company",
    status: "Pending",
    amount: 250,
    paidAmount: 0,
  };
  await api("PATCH", organization + "/state", {
    changes: [{ resource: "invoices", version: 0, value: [invoice] }],
  });
  await api(
    "PATCH",
    organization + "/state",
    {
      changes: [
        {
          resource: "invoices",
          version: 1,
          value: [{ ...invoice, paidAmount: 250.01 }],
        },
      ],
    },
    400,
  );
  assert.deepEqual(await api("GET", organization + "/records/invoices"), {
    value: [invoice],
    version: 1,
  });

  const paid = { ...invoice, paidAmount: 250, status: "Paid" };
  await api("PATCH", organization + "/state", {
    changes: [{ resource: "invoices", version: 1, value: [paid] }],
  });
  assert.deepEqual(await api("GET", organization + "/records/invoices"), {
    value: [paid],
    version: 2,
  });
  const { value: [owner] } = await api("GET", organization + "/records/team");
  const payment = {
    id: "PAY-1", linkedRecord: invoice.id, date: "2026-12-14",
    description: "Invoice payment", category: "Client Revenue", method: "Bank",
    amount: 250, kind: "Income", status: "Completed", postedByMemberId: "submitted-value",
  };
  await api("PATCH", organization + "/state", {
    changes: [{ resource: "transactions", version: 0, value: [payment] }],
  });
  const { value: [savedPayment], version } = await api("GET", organization + "/records/transactions");
  assert.equal(savedPayment.postedByMemberId, owner.id);
  await api("PATCH", organization + "/state", {
    changes: [{ resource: "transactions", version, value: [{ ...payment, description: "Updated description" }] }],
  });
  assert.equal((await api("GET", organization + "/records/transactions")).value[0].postedByMemberId, owner.id);
});
