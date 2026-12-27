import assert from "node:assert/strict";
import { test } from "node:test";
import { runScheduledWork } from "../../src/jobs/worker.ts";
import type { Account } from "../../src/modules/accounts/accounts.validation.ts";
import { seedOrganization } from "../../scripts/seed.ts";
import { createFixture } from "./fixtures.ts";

test("MongoDB persists email OTP, sessions, workspace access and client mutations", async (t) => {
  const { db, config, client, register, mailTo, mailCode, password } =
    await createFixture(t);
  const ownerEmail = "owner@example.test";
  const owner = await register(ownerEmail, "Workspace Owner");
  assert.equal(owner.session.workspaces[0].role, "owner");
  assert.equal(
    await db.users.countDocuments({ "otp.verify.hash": { $exists: true } }),
    0,
  );
  const base = "/workspaces/" + owner.session.workspaces[0].slug;
  await client()("GET", base + "/state", undefined, 401);
  await owner.api("POST", "/auth/logout", {}, 403, false);

  const before = (await owner.api("GET", base + "/state")).state;
  const emailByRole = {
    Admin: "admin@example.test",
    "Finance Manager": "finance@example.test",
    Employee: "employee@example.test",
  };
  const legacyInviteId = "INV-1.2345678901234568e+22";
  await owner.api("PATCH", base + "/state", {
    changes: [
      {
        resource: "team",
        version: before.team.version,
        value: [
          ...before.team.value,
          ...Object.entries(emailByRole).map(([role, email], index) => ({
            id: role === "Finance Manager" ? legacyInviteId : "INV-" + index,
            name: role + " Fixture",
            email,
            role,
            status: "Pending",
          })),
        ],
      },
    ],
  });
  const financeEmail = emailByRole["Finance Manager"];
  const invitationSubject = `Invitation to ${owner.session.workspaces[0].name}`;
  assert.equal((await mailTo(financeEmail, invitationSubject)).length, 1);
  async function financeMembership() {
    const { value } = await owner.api("GET", base + "/records/team");
    return value.find((member: { id: string }) => member.id === legacyInviteId);
  }
  const pendingFinance = await financeMembership();
  assert.equal(pendingFinance.status, "Pending");
  assert.ok(Math.abs(Date.now() - Date.parse(pendingFinance.invitedAt)) < 60_000);
  const resend = `${base}/team/${encodeURIComponent(legacyInviteId)}/resend`;
  assert.deepEqual(await owner.api("POST", resend), { sent: true });
  assert.equal((await financeMembership()).invitedAt, pendingFinance.invitedAt);
  await owner.api("POST", resend, undefined, 409);
  const invitations = await mailTo(financeEmail, invitationSubject);
  assert.equal(invitations.length, 2);
  function invitationWorkspace(message: string) {
    const body = message.replace(/=\r?\n/g, "").replace(/=3D/g, "=");
    const [registerLink, loginLink] = [
      ...body.matchAll(/^https?:\/\/\S+$/gm),
    ].map(([url]) => new URL(url));
    assert.equal(registerLink.pathname, "/register");
    assert.equal(loginLink.pathname, "/login");
    for (const link of [registerLink, loginLink]) {
      assert.equal(link.origin, config.CLIENT_ORIGIN);
      assert.equal(
        link.searchParams.get("workspace"),
        owner.session.workspaces[0].slug,
      );
    }
    return registerLink.searchParams.get("workspace") ?? undefined;
  }
  const [adminInvitation] = await mailTo(emailByRole.Admin, invitationSubject);
  const admin = await register(
    emailByRole.Admin,
    "Admin User",
    invitationWorkspace(adminInvitation),
  );
  const finance = await register(
    financeEmail,
    "Finance User",
    invitationWorkspace(invitations[0]),
  );
  invitationWorkspace(invitations[1]);
  const employee = await register(emailByRole.Employee, "Staff User");
  assert.equal(admin.organizationSetupRequired, false);
  assert.equal(finance.organizationSetupRequired, false);
  assert.equal(employee.organizationSetupRequired, false);
  assert.equal(admin.session.workspaces[0].role, "admin");
  assert.equal(finance.session.workspaces[0].role, "finance");
  const activeFinance = await financeMembership();
  assert.equal(activeFinance.status, "Active");
  assert.equal(activeFinance.invitedAt, pendingFinance.invitedAt);
  assert.ok(Date.parse(activeFinance.joinedDate) >= Date.parse(activeFinance.invitedAt));
  await owner.api("POST", resend, undefined, 404);
  assert.equal(employee.session.workspaces[0].role, "employee");

  const organization = "/organizations/" + owner.session.workspaces[0].slug;
  assert.deepEqual(
    await owner.api("GET", organization),
    await owner.api("GET", base),
  );
  await client()("GET", organization + "/state", undefined, 401);
  await employee.api("GET", organization + "/accounts", undefined, 403);
  const access = await employee.api("GET", organization + "/access");
  assert.equal(access.expenseScope, "own");
  assert.deepEqual(access.resources.accounts, { read: false, write: false });
  assert.deepEqual(access.resources.expenses, { read: true, write: true });
  assert.equal(await seedOrganization(db, owner.session.workspaces[0].slug), 1);
  assert.equal(await seedOrganization(db, owner.session.workspaces[0].slug), 0);
  const seeded = await owner.api("GET", organization + "/records/customers");
  assert.equal(seeded.value[0].id, "SEED-CUSTOMER-1");
  const sampleCustomer = { ...seeded.value[0], id: "CUS-NEW", company: "New Customer" };
  const customerState = (await owner.api("PATCH", organization + "/state", {
    changes: [{ resource: "customers", version: seeded.version, value: [...seeded.value, sampleCustomer] }],
  })).state.customers;
  const [legacyCustomer, newCustomer] = customerState.value;
  assert.equal(legacyCustomer.createdAt, undefined);
  assert.ok(Math.abs(Date.now() - Date.parse(newCustomer.createdAt)) < 60_000);
  const updatedCustomers = (await owner.api("PATCH", organization + "/state", {
    changes: [{ resource: "customers", version: customerState.version, value: [legacyCustomer, { ...newCustomer, contact: "Updated Contact", createdAt: "2000-01-01" }] }],
  })).state.customers.value;
  assert.equal(updatedCustomers[1].createdAt, newCustomer.createdAt);

  const avatar =
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  for (const { api } of [owner, admin, finance]) {
    const { profile } = (await api("GET", base + "/state")).state;
    assert.equal(profile.value, null);
    const updated = await api("PATCH", base + "/state", {
      changes: [
        { resource: "profile", version: profile.version, value: { avatar } },
      ],
    });
    assert.equal(updated.state.profile.value.avatar, avatar);
    const reloaded = await api("GET", base + "/state");
    assert.equal(reloaded.state.profile.value.avatar, avatar);
  }
  assert.equal(
    (await employee.api("GET", base + "/state")).state.profile.value,
    null,
  );

  const initialBranding = await owner.api("GET", base + "/state");
  assert.equal(initialBranding.workspace.logoVersion, null);
  const settingsVersion = initialBranding.state.settings.version;
  await owner.api("GET", base + "/logo", undefined, 404);
  await client()("GET", base + "/logo", undefined, 401);

  const organizationName = "Branded Workspace";
  const logoBytes = Buffer.from(
    "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
    "base64",
  );
  const logo = `data:image/gif;base64,${logoBytes.toString("base64")}`;
  const settings = {
    company: organizationName,
    email: ownerEmail,
    gstin: "fixture-tax-id",
    logo,
  };
  const logoUpdate = {
    changes: [
      { resource: "settings", version: settingsVersion, value: settings },
    ],
  };
  await admin.api("PATCH", base + "/state", logoUpdate, 403);
  const branded = await owner.api("PATCH", base + "/state", logoUpdate);
  assert.equal(branded.workspace.logoVersion, settingsVersion + 1);
  assert.equal(branded.workspace.name, organizationName);
  for (const { api } of [owner, admin, finance, employee]) {
    const branding = await api("GET", organization + "/state");
    assert.equal(branding.workspace.logoVersion, settingsVersion + 1);
    assert.equal(branding.workspace.name, organizationName);
    assert.equal(Boolean(branding.state.settings), api === owner.api);
    const image = await api.request(
      "GET",
      base + `/logo?v=${settingsVersion + 1}`,
    );
    assert.equal(image.status, 200);
    assert.equal(image.headers.get("content-type"), "image/gif");
    assert.deepEqual(Buffer.from(await image.arrayBuffer()), logoBytes);
  }
  const removed = await owner.api("PATCH", base + "/state", {
    changes: [
      {
        resource: "settings",
        version: settingsVersion + 1,
        value: { ...settings, logo: null },
      },
    ],
  });
  assert.equal(removed.workspace.logoVersion, null);
  const employeeWithoutLogo = await employee.api("GET", base + "/state");
  assert.equal(employeeWithoutLogo.workspace.logoVersion, null);
  assert.equal(employeeWithoutLogo.workspace.name, organizationName);
  await employee.api("GET", base + "/logo", undefined, 404);

  await employee.api("GET", base + "/records/invoices", undefined, 403);
  await admin.api(
    "PATCH",
    base + "/state",
    {
      changes: [
        {
          resource: "accounts",
          value: { accounts: [], movements: [] },
          version: 0,
        },
      ],
    },
    403,
  );

  const outsidersWorkspace =
    "/workspaces/" +
    (await register("other@example.test", "Other Owner")).session.workspaces[0]
      .slug;
  await employee.api("GET", outsidersWorkspace + "/state", undefined, 404);
  const expense = {
    id: "EXP-101",
    amount: 90,
    description: "Stationery",
    category: "Office",
    method: "Card",
    date: "2026-12-12",
    status: "Pending",
    recurring: false,
    reimbursable: false,
  };
  const submitted = await employee.api("PATCH", base + "/state", {
    changes: [{ resource: "expenses", version: 0, value: [expense] }],
  });
  assert.equal(
    submitted.state.expenses.value[0].submittedBy,
    "Employee Fixture",
  );
  await employee.api(
    "PATCH",
    base + "/state",
    {
      changes: [
        {
          resource: "expenses",
          version: 1,
          value: [{ ...expense, status: "Approved" }],
        },
      ],
    },
    403,
  );
  const ledger = {
    accounts: [
      {
        id: "ACC-1",
        name: "Cash",
        balance: 123,
        kind: "Bank",
        status: "Active",
        accountNumber: "unnecessary-full-number",
      },
      {
        id: "ACC-2",
        name: "Reserve",
        balance: 10,
        kind: "Bank",
        status: "Active",
      },
    ],
    movements: [],
  };
  await finance.api("PATCH", base + "/state", {
    changes: [{ resource: "accounts", version: 0, value: ledger }],
  });
  const stored = await owner.api("GET", base + "/records/accounts");
  assert.equal(stored.value.accounts[0].balance, 123);
  assert.equal(stored.value.accounts[0].accountNumber, undefined);
  assert.deepEqual(
    await owner.api("GET", organization + "/accounts?page=2&limit=1"),
    {
      items: [stored.value.accounts[1]],
      page: 2,
      limit: 1,
      total: 2,
    },
  );
  await finance.api(
    "PATCH",
    base + "/state",
    { changes: [{ resource: "accounts", version: 0, value: ledger }] },
    409,
  );
  await finance.api(
    "PATCH",
    base + "/state",
    {
      changes: [
        {
          resource: "accounts",
          version: 1,
          value: {
            ...ledger,
            accounts: ledger.accounts.map((row) => ({ ...row, balance: 500 })),
          },
        },
      ],
    },
    403,
  );
  await finance.api("POST", base + "/transfers", {
    id: "TRF-1",
    fromId: "ACC-1",
    toId: "ACC-2",
    amount: 23,
    date: "2026-01-01",
  });
  assert.deepEqual(
    (await owner.api("GET", base + "/records/accounts")).value.accounts.map(
      (row: Account) => row.balance,
    ),
    [100, 33],
  );
  await finance.api(
    "POST",
    base + "/transfers",
    {
      id: "TRF-1",
      fromId: "ACC-1",
      toId: "ACC-2",
      amount: 23,
      date: "2026-01-01",
    },
    409,
  );
  const tomorrow = new Date(Date.now() + 2 * 86400000);
  await finance.api("POST", base + "/transfers", {
    id: "TRF-2",
    fromId: "ACC-1",
    toId: "ACC-2",
    amount: 1,
    date: tomorrow.toISOString().slice(0, 10),
    schedule: true,
  });
  await runScheduledWork(db, () => Promise.resolve(), tomorrow);
  await runScheduledWork(db, () => Promise.resolve(), tomorrow);
  assert.deepEqual(
    (await owner.api("GET", base + "/records/accounts")).value.accounts.map(
      (row: Account) => row.balance,
    ),
    [99, 34],
  );
  const report = {
    id: 1,
    name: "Expenses",
    category: "Expenses",
    format: "CSV",
    status: "Ready",
  };
  await admin.api("PATCH", base + "/state", {
    changes: [{ resource: "reports", version: 0, value: [report] }],
  });
  assert.equal(
    (await finance.api("GET", base + "/records/reports")).value[0].name,
    "Expenses",
  );
  await owner.api("POST", "/auth/forgot-password", { email: ownerEmail }, 202);
  const resetCode = await mailCode(
    ownerEmail,
    "Reset your Founder OS password",
  );
  const replacement = "Fixture-only-New-Password";
  await owner.api("POST", "/auth/reset-password", {
    email: ownerEmail,
    password: replacement,
    code: resetCode,
  });
  await owner.api("GET", "/auth/me", undefined, 401);
  await owner.api("POST", "/auth/login", { email: ownerEmail, password }, 401);
  await owner.api("POST", "/auth/login", {
    email: ownerEmail,
    password: replacement,
  });
  await owner.api("POST", "/auth/logout");
  await owner.api("GET", "/auth/me", undefined, 401);
});
