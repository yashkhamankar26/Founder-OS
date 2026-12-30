import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture } from "./fixtures.js";

test("reconciliation updates preserve history and imported references", async (t) => {
  const { register } = await createFixture(t);
  const { api, session } = await register(
    "owner@example.test",
    "Reconciliation Owner",
  );
  const organization = "/organizations/" + session.workspaces[0].slug;
  const entry = {
    id: "ROW-1",
    accountId: "ACC-1",
    amount: 200,
    status: "Unmatched",
  };
  const initial = { entries: [entry], history: [], imported: ["IMPORT-1"] };
  await api("PATCH", organization + "/state", {
    changes: [{ resource: "reconciliation", version: 0, value: initial }],
  });

  const matched = {
    ...initial,
    entries: [{ ...entry, status: "Matched" }],
    history: [{ entryId: entry.id, transactionId: "TX-1" }],
  };
  await api("PATCH", organization + "/state", {
    changes: [{ resource: "reconciliation", version: 1, value: matched }],
  });
  assert.deepEqual(await api("GET", organization + "/records/reconciliation"), {
    value: matched,
    version: 2,
  });
});
