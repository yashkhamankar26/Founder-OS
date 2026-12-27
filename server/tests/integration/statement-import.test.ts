import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture } from "./fixtures.ts";

test("statement import records are validated, persisted, and versioned", async (t) => {
  const { register } = await createFixture(t);
  const { api, session } = await register("owner@example.test", "Import Owner");
  const organization = "/organizations/" + session.workspaces[0].slug;
  const record = {
    id: "IMPORT-1",
    accountId: "ACC-1",
    fileName: "march.csv",
    entries: 3,
  };

  await api(
    "PATCH",
    organization + "/state",
    {
      changes: [
        {
          resource: "imports",
          version: 0,
          value: [{ ...record, entries: -1 }],
        },
      ],
    },
    400,
  );
  const payload = {
    changes: [{ resource: "imports", version: 0, value: [record] }],
  };
  await api("PATCH", organization + "/state", payload);
  await api("PATCH", organization + "/state", payload, 409);
  assert.deepEqual(await api("GET", organization + "/records/imports"), {
    value: [record],
    version: 1,
  });
});
