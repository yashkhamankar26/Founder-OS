import assert from "node:assert/strict";
import { test } from "node:test";
import { createFixture } from "./fixtures.ts";

test("a new owner verifies email, creates an organization, then signs in", async (t) => {
  const { client, db, mailCode, password } = await createFixture(t);
  const registration = client();
  const email = "onboarding@example.test";
  const credentials = { email, password };
  const details = {
    company: "TechNova Solutions",
    businessType: "Private Limited Company",
    industry: "Technology",
    organizationSize: "1–10 employees",
    country: "IN",
    timeZone: "Asia/Kolkata",
    domain: "technova.example",
    logo: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+XU2kAAAAASUVORK5CYII=",
  };

  await registration(
    "POST",
    "/auth/register",
    { ...credentials, name: "Workspace Owner" },
    202,
  );
  await registration("POST", "/auth/organization-setup", details, 401);
  const code = await mailCode(email, "Verify your Founder OS email");
  assert.deepEqual(
    await registration("POST", "/auth/verify-email", { email, code }),
    {
      verified: true,
      organizationSetupRequired: true,
    },
  );
  assert.deepEqual(await registration("GET", "/auth/organization-setup"), {
    available: true,
  });
  assert.equal(await db.workspaces.countDocuments(), 0);
  await registration("GET", "/auth/me", undefined, 401);

  // Signing in on another device resumes setup without creating a session.
  const signIn = client();
  await signIn("POST", "/auth/login", credentials, 409);
  await registration("POST", "/auth/organization-setup", details, 401);
  await signIn(
    "POST",
    "/auth/organization-setup",
    { ...details, company: " " },
    400,
  );
  assert.deepEqual(await signIn("POST", "/auth/organization-setup", details), {
    saved: true,
  });
  assert.deepEqual(await signIn("GET", "/auth/organization-setup"), {
    available: false,
  });
  await signIn("POST", "/auth/organization-setup", details, 401);
  await signIn("GET", "/auth/me", undefined, 401);

  const {
    workspaces: [workspace],
  } = await signIn("POST", "/auth/login", credentials);
  assert.equal(workspace.name, details.company);
  assert.equal(workspace.role, "owner");
  const { workspace: branded, state } = await signIn(
    "GET",
    `/organizations/${workspace.slug}/state`,
  );
  assert.equal(branded.logoVersion, 1);
  assert.deepEqual(state.settings.value, { ...details, email });
  assert.equal(await db.workspaces.countDocuments(), 1);
});
