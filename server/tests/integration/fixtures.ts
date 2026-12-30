import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import type { Server } from "node:http";
import { readConfig } from "../../src/config/env.js";
import { connectDatabase, type Database } from "../../src/config/database.js";
import { createApp } from "../../src/app.js";
import { createMailer, type SendMail } from "../../src/infrastructure/email/mailer.js";

export async function createFixture(t: TestContext, reminderMail?: SendMail) {
  const mailDir = await mkdtemp(join(tmpdir(), "founder-os-mail-"));
  const config = readConfig({
    MONGODB_URI: process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017",
    MONGODB_DATABASE: "founder_os_test_" + randomUUID().replaceAll("-", ""),
    GEMINI_API_KEY: "test-only",
    OTP_SECRET: randomBytes(32).toString("hex"),
    MAIL_MODE: "file",
    MAIL_DIR: mailDir,
  });
  let db: Database | undefined;
  let server: Server | undefined;
  t.after(async () => {
    if (server) {
      const listener = server;
      await new Promise<void>((resolve) => listener.close(() => resolve()));
    }
    if (db) {
      try {
        await db.db.dropDatabase();
      } finally {
        await db.close();
      }
    }
    await rm(mailDir, { force: true, recursive: true });
  });
  db = await connectDatabase(config);
  const fileMail = createMailer(config);
  server = createApp(db, reminderMail ? { ...config, MAIL_MODE: "smtp" } : config,
    reminderMail ? (to, subject, body, attachments) => to === "billing@example.test" ? reminderMail(to, subject, body, attachments) : fileMail(to, subject, body, attachments) : fileMail,
  ).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const origin = `http://127.0.0.1:${address.port}/api/v1`;
  const password = "Fixture-only-Password-20";

  function client() {
    const cookies = new Map<string, string>();
    async function request(method: string, route: string, body?: unknown, browser = true) {
      const result = await fetch(origin + route, {
        method,
        headers: {
          ...(browser ? { "X-Founder-Client": "1" } : {}),
          ...(body ? { "Content-Type": "application/json" } : {}),
          Cookie: Array.from(cookies, ([key, value]) => `${key}=${value}`).join(
            "; ",
          ),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      for (const cookie of result.headers.getSetCookie()) {
        assert.match(cookie, /HttpOnly/i);
        const [key, value] = cookie.split(";")[0].split("=");
        if (value) cookies.set(key, value);
        else cookies.delete(key);
      }
      return result;
    }
    async function api(method: string, route: string, body?: unknown, expected = 200, browser = true) {
      const result = await request(method, route, body, browser);
      const payload = await result.json();
      assert.equal(result.status, expected, JSON.stringify(payload));
      return payload.data;
    }
    return Object.assign(api, { request });
  }

  async function mailTo(email: string, subject: string) {
    const messages = await Promise.all(
      (await readdir(mailDir)).map((file) =>
        readFile(join(mailDir, file), "utf8"),
      ),
    );
    return messages.filter(
      (message) =>
        message.includes(`To: ${email}`) &&
        message.includes(`Subject: ${subject}`),
    );
  }

  async function mailCode(email: string, subject: string, workspace?: string) {
    const [found] = await mailTo(email, subject);
    assert.ok(
      found,
      "Nodemailer should deliver an email into the isolated outbox",
    );
    const body = found.replace(/=\r?\n/g, "").replace(/=3D/g, "=");
    if (workspace) {
      const verificationUrl = body.match(/^https?:\/\/\S+$/m)?.[0];
      assert.ok(verificationUrl);
      const verificationLink = new URL(verificationUrl);
      assert.equal(verificationLink.pathname, "/verify-email");
      assert.equal(verificationLink.searchParams.get("workspace"), workspace);
    }
    const match = body.match(/code is (\d{6})/);
    assert.ok(match, "Email should contain a six-digit code");
    return match[1];
  }

  async function register(email: string, name: string, workspace?: string) {
    const api = client();
    await api("POST", "/auth/register", { email, name, password, workspace }, 202);
    await api("POST", "/auth/login", { email, password }, 403);
    const code = await mailCode(email, "Verify your Founder OS email", workspace);
    await client()("POST", "/auth/verify-email", { email, code }, 400);
    await api(
      "POST",
      "/auth/verify-email",
      { email, code: code === "999999" ? "000000" : "999999" },
      400,
    );
    const { organizationSetupRequired } = await api("POST", "/auth/verify-email", { email, code });
    await api("POST", "/auth/verify-email", { email, code }, 400);
    if (organizationSetupRequired) {
      await api("POST", "/auth/organization-setup", {
        company: `${name} Workspace`, businessType: "Other", industry: "Technology",
        organizationSize: "1–10 employees", country: "IN", timeZone: "Asia/Kolkata",
      });
    }
    return {
      api,
      organizationSetupRequired,
      session: await api("POST", "/auth/login", { email, password, workspace }),
    };
  }

  return { db, config, client, register, mailTo, mailCode, password };
}
