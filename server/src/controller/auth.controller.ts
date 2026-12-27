import {
  createHmac,
  randomBytes,
  randomInt,
  randomUUID,
  scrypt as derive,
} from "node:crypto";
import { promisify } from "node:util";
import type { Request, RequestHandler } from "express";
import { z } from "zod";
import { bad, HttpError, unauthorized } from "../common/errors/app-error.ts";
import { cookieName, digest, readCookie } from "../common/middleware/authenticate.ts";
import { parse } from "../common/middleware/validate-request.ts";
import { reply } from "../common/utils/reply.ts";
import type { Database } from "../config/database.ts";
import type { ServerConfig } from "../config/env.ts";
import type { SendMail } from "../infrastructure/email/mailer.ts";
import { createOwnerWorkspace, hasWorkspaceAccess, openWorkspaces } from "../modules/organizations/organization.service.ts";
import { organizationDetails, organizationId } from "../modules/organizations/organization.validation.ts";
import { publicUser, type OtpPurpose, type User } from "../modules/users/user.model.ts";

const scrypt = promisify(derive);
const registrationName = "founder_os_registration";
const setupCookie = "founder_os_organization_setup";
const sessionLife = 7 * 86400000;
const otpLife = 10 * 60000;
const setupLife = 30 * 60000;
const email = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());
const password = z.string().min(10).max(128);
const enteredPassword = z.string().min(1).max(128);
const inviteWorkspace = organizationId.optional();
const pin = z
  .string()
  .regex(/^\d{6}$/, "Enter the six-digit code from your email.");

function issueSetupToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, organizationSetup: { tokenHash: digest(token), expiresAt: new Date(Date.now() + setupLife) } };
}
async function passwordDigest(value: string, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + (await scrypt(value, salt, 64) as Buffer).toString("hex");
}

function maxAttempts(collection: Database["accountLimits"], id: string, limit: number, duration: number) {
  const now = new Date();
  return collection
    .findOneAndUpdate(
      { _id: id },
      [
        {
          $set: {
            attempts: {
              $cond: [
                { $gt: ["$expiresAt", now] },
                { $add: ["$attempts", 1] },
                1,
              ],
            },
            expiresAt: {
              $cond: [
                { $gt: ["$expiresAt", now] },
                "$expiresAt",
                new Date(+now + duration),
              ],
            },
          },
        },
      ],
      { upsert: true, returnDocument: "after" },
    )
    .then((row) => {
      if ((row?.attempts ?? 0) > limit)
        throw new HttpError(
          429,
          "RATE_LIMIT",
          "Too many attempts. Try again in a few minutes.",
        );
    });
}

export function createAuthController(db: Database, config: ServerConfig, sendMail: SendMail) {
  const cookie = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: config.CLIENT_ORIGIN.startsWith("https:"),
    path: "/",
  };

  async function setupUser(req: Request) {
    const token = readCookie(req, setupCookie);
    if (!token) return null;
    return db.users.findOne({ verified: true, "organizationSetup.tokenHash": digest(token), "organizationSetup.expiresAt": { $gt: new Date() } });
  }
  const otpDigest = (address: string, purpose: OtpPurpose, nonce: string, code: string) =>
    createHmac("sha256", config.OTP_SECRET)
      .update(JSON.stringify([address, purpose, nonce, code]))
      .digest("hex");

  async function sendCode(user: User, purpose: OtpPurpose, workspace?: string) {
    const now = new Date();
    const nonce = randomUUID();
    const code = String(randomInt(0, 1000000)).padStart(6, "0");
    const field = `otp.${purpose}`;
    const changed = await db.users.updateOne(
      {
        _id: user._id,
        epoch: user.epoch,
        verified: purpose === "reset",
        ...(purpose === "verify" ? { registration: user.registration } : {}),
        $or: [
          { [`${field}.issuedAt`]: { $exists: false } },
          { [`${field}.issuedAt`]: { $lte: new Date(+now - 60000) } },
        ],
      },
      {
        $set: {
          [field]: {
            nonce,
            hash: otpDigest(user.email, purpose, nonce, code),
            issuedAt: now,
            expiresAt: new Date(+now + otpLife),
            attempts: 0,
          },
        },
      },
    );
    if (!changed.modifiedCount) return;
    try {
      const link = new URL(purpose === "reset" ? "/reset-password" : "/verify-email", config.CLIENT_ORIGIN);
      if (purpose === "verify" && workspace) link.searchParams.set("workspace", workspace);
      await sendMail(
        user.email,
        purpose === "reset"
          ? "Reset your Founder OS password"
          : "Verify your Founder OS email",
        `Your Founder OS ${purpose === "reset" ? "password reset" : "email verification"} code is ${code}. It expires in 10 minutes.\n\n${link}\n\nOpen the link and enter this code. If you did not request this code, you can ignore this email.`,
      );
    } catch (error) {
      await db.users.updateOne(
        { _id: user._id, [`${field}.nonce`]: nonce },
        { $unset: { [field]: "" } },
      );
      throw error;
    }
  }

  async function verifyCode(address: string, purpose: OtpPurpose, code: string, changes: Partial<User>, registration?: string) {
    const current = await db.users.findOne({
      email: address,
      verified: purpose === "reset",
    });
    const target = current?.otp?.[purpose];
    if (!current || !target)
      throw bad(
        "This code is incorrect, expired, or already used. Request a new code.",
      );
    const field = `otp.${purpose}`;
    const filter = {
      _id: current._id,
      epoch: current.epoch,
      [`${field}.nonce`]: target.nonce,
      ...(purpose === "verify" && registration ? { registration: digest(registration) } : {}),
      [`${field}.expiresAt`]: { $gt: new Date() },
      [`${field}.attempts`]: { $lt: 5 },
    };
    const applied = await db.users.updateOne(
      {
        ...filter,
        [`${field}.hash`]: otpDigest(address, purpose, target.nonce, code),
      },
      {
        $set: purpose === "reset" && current.organizationSetup
          ? { ...changes, "organizationSetup.expiresAt": new Date(0) }
          : changes,
        $unset: {
          [field]: "",
          ...(purpose === "verify" ? { registration: "" } : {}),
        },
      },
    );
    if (applied.modifiedCount) return;
    await db.users.updateOne(filter, { $inc: { [`${field}.attempts`]: 1 } });
    throw bad(
      "This code is incorrect, expired, or already used. Request a new code.",
    );
  }

  const register: RequestHandler = async (req, res) => {
    const data = parse(
      z
        .object({ name: z.string().trim().min(2).max(120), email, password, workspace: inviteWorkspace })
        .strict(),
      req.body,
    );
    await maxAttempts(
      db.accountLimits,
      `register:${data.email}`,
      5,
      15 * 60000,
    );
    const existing = await db.users.findOne({ email: data.email });
    const registration = randomBytes(32).toString("base64url");
    if (!existing) {
      const user = {
        _id: randomUUID(),
        name: data.name,
        email: data.email,
        hash: await passwordDigest(data.password),
        registration: digest(registration),
        epoch: randomUUID(),
        verified: false,
        createdAt: new Date(),
      };
      try {
        await db.users.insertOne(user);
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === 11000) return reply(res, { accepted: true }, 202);
        throw error;
      }
      res.cookie(registrationName, registration, {
        ...cookie,
        maxAge: 86400000,
      });
      await sendCode(user, "verify", data.workspace);
    } else if (!existing.verified) {
      const currentToken = readCookie(req, registrationName);
      if (currentToken && digest(currentToken) === existing.registration) {
        await sendCode(existing, "verify", data.workspace);
      } else {
        // A new signup can replace an unverified attempt. The code and browser token rotate together.
        const updated = await db.users.findOneAndUpdate(
          {
            _id: existing._id,
            verified: false,
            registration: existing.registration,
            $or: [
              { "otp.verify.issuedAt": { $exists: false } },
              { "otp.verify.issuedAt": { $lte: new Date(Date.now() - 60000) } },
            ],
          },
          {
            $set: {
              name: data.name,
              hash: await passwordDigest(data.password),
              registration: digest(registration),
              epoch: randomUUID(),
            },
            $unset: { "otp.verify": "" },
          },
          { returnDocument: "after" },
        );
        if (updated) {
          res.cookie(registrationName, registration, {
            ...cookie,
            maxAge: 86400000,
          });
          await sendCode(updated, "verify", data.workspace);
        }
      }
    }
    reply(res, { accepted: true }, 202);
  };

  const resendVerification: RequestHandler = async (req, res) => {
    const data = parse(z.object({ email, workspace: inviteWorkspace }).strict(), req.body);
    await maxAttempts(
      db.accountLimits,
      `verify-mail:${data.email}`,
      5,
      15 * 60000,
    );
    const token = readCookie(req, registrationName);
    const user =
      token &&
      (await db.users.findOne({
        email: data.email,
        verified: false,
        registration: digest(token),
      }));
    if (user) await sendCode(user, "verify", data.workspace);
    reply(res, { accepted: true }, 202);
  };

  const verifyEmail: RequestHandler = async (req, res) => {
    const data = parse(z.object({ email, code: pin }).strict(), req.body);
    const token = readCookie(req, registrationName);
    if (!token)
      throw bad(
        "Open this page in the browser you used to register, or register again here to request a new code.",
      );
    const setup = await hasWorkspaceAccess(db, data.email) ? undefined : issueSetupToken();
    await verifyCode(
      data.email,
      "verify",
      data.code,
      { verified: true, verifiedAt: new Date(), ...(setup && { organizationSetup: setup.organizationSetup }) },
      token,
    );
    res.clearCookie(registrationName, cookie);
    if (setup) res.cookie(setupCookie, setup.token, { ...cookie, expires: setup.organizationSetup.expiresAt });
    reply(res, { verified: true, organizationSetupRequired: Boolean(setup) });
  };

  const getOrganizationSetup: RequestHandler = async (req, res) => {
    reply(res, { available: Boolean(await setupUser(req)) });
  };

  const saveOrganizationSetup: RequestHandler = async (req, res) => {
    const user = await setupUser(req);
    if (!user?.organizationSetup) throw unauthorized();
    const details = parse(organizationDetails, req.body);
    if (!(await hasWorkspaceAccess(db, user.email))) await createOwnerWorkspace(db, user, details);
    await db.users.updateOne({ _id: user._id, "organizationSetup.tokenHash": user.organizationSetup.tokenHash }, { $unset: { organizationSetup: "" } });
    res.clearCookie(setupCookie, cookie);
    reply(res, { saved: true });
  };

  const forgotPassword: RequestHandler = async (req, res) => {
    const data = parse(z.object({ email }).strict(), req.body);
    await maxAttempts(
      db.accountLimits,
      `reset-mail:${data.email}`,
      5,
      15 * 60000,
    );
    const user = await db.users.findOne({ email: data.email, verified: true });
    if (user) await sendCode(user, "reset");
    reply(res, { accepted: true }, 202);
  };

  const resetPassword: RequestHandler = async (req, res) => {
    const data = parse(
      z.object({ email, code: pin, password }).strict(),
      req.body,
    );
    await maxAttempts(db.accountLimits, `reset:${data.email}`, 10, 15 * 60000);
    await verifyCode(data.email, "reset", data.code, {
      hash: await passwordDigest(data.password),
      epoch: randomUUID(),
    });
    reply(res, { reset: true });
  };

  const login: RequestHandler = async (req, res) => {
    const data = parse(
      z
        .object({
          email,
          password: enteredPassword,
          workspace: z.string().max(80).optional(),
        })
        .strict(),
      req.body,
    );
    await maxAttempts(db.accountLimits, `login:${data.email}`, 15, 15 * 60000);
    const user = await db.users.findOne({ email: data.email });
    const candidate = await passwordDigest(
      data.password,
      user?.hash.split(":")[0] || "0".repeat(32),
    );
    if (!user || candidate !== user.hash)
      throw new HttpError(
        401,
        "INVALID_CREDENTIALS",
        "Email or password is incorrect.",
      );
    if (!user.verified)
      throw new HttpError(
        403,
        "EMAIL_UNVERIFIED",
        "Enter the verification code sent to your email.",
      );
    if (user.organizationSetup && !(await hasWorkspaceAccess(db, user.email))) {
      const setup = issueSetupToken();
      await db.users.updateOne({ _id: user._id, epoch: user.epoch, organizationSetup: { $exists: true } }, { $set: { organizationSetup: setup.organizationSetup } });
      res.cookie(setupCookie, setup.token, { ...cookie, expires: setup.organizationSetup.expiresAt });
      throw new HttpError(409, "ORGANIZATION_SETUP_REQUIRED", "Complete your organization details before signing in.");
    }
    const workspaces = await openWorkspaces(db, user, data.workspace);
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + sessionLife);
    await db.sessions.insertOne({
      _id: digest(token),
      id: randomUUID(),
      userId: user._id,
      epoch: user.epoch,
      createdAt: new Date(),
      expiresAt,
      device: (req.get("user-agent") || "Unknown device").slice(0, 250),
    });
    res.cookie(cookieName, token, { ...cookie, expires: expiresAt });
    reply(res, { user: publicUser(user), workspaces });
  };

  const logout: RequestHandler = async (req, res) => {
    const token = readCookie(req, cookieName);
    if (token) await db.sessions.deleteOne({ _id: digest(token) });
    res.clearCookie(cookieName, cookie);
    reply(res, { signedOut: true });
  };

  const getCurrentUser: RequestHandler = async (req, res) => {
    const { user } = req.auth;
    reply(res, {
      user: publicUser(user),
      workspaces: await openWorkspaces(db, user, undefined, false),
    });
  };

  const listSessions: RequestHandler = async (req, res) => {
    const { user, session } = req.auth;
    const rows = await db.sessions
      .find(
        { userId: user._id, epoch: user.epoch, expiresAt: { $gt: new Date() } },
        {
          projection: { _id: 0, id: 1, device: 1, createdAt: 1, expiresAt: 1 },
        },
      )
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    reply(
      res,
      rows.map((row) => ({ ...row, current: row.id === session.id })),
    );
  };

  const revokeOtherSessions: RequestHandler = async (req, res) => {
    const { user, session } = req.auth;
    const result = await db.sessions.deleteMany({
      userId: user._id,
      _id: { $ne: session._id },
    });
    reply(res, { revoked: result.deletedCount });
  };

  const revokeSession: RequestHandler<{ id: string }> = async (req, res) => {
    await db.sessions.deleteOne({
      userId: req.auth.user._id,
      id: parse(z.uuid(), req.params.id),
    });
    if (req.params.id === req.auth.session.id)
      res.clearCookie(cookieName, cookie);
    reply(res, { revoked: true });
  };

  const changePassword: RequestHandler = async (req, res) => {
    const data = parse(
      z.object({ currentPassword: enteredPassword, password }).strict(),
      req.body,
    );
    const user = req.auth.user;
    if (
      (await passwordDigest(data.currentPassword, user.hash.split(":")[0])) !==
      user.hash
    )
      throw bad("Current password is incorrect.");
    const changed = await db.users.updateOne(
      { _id: user._id, epoch: user.epoch },
      {
        $set: {
          hash: await passwordDigest(data.password),
          epoch: randomUUID(),
        },
        $unset: { "otp.reset": "" },
      },
    );
    if (!changed.modifiedCount) throw unauthorized();
    res.clearCookie(cookieName, cookie);
    reply(res, { changed: true });
  };

  return {
    register,
    resendVerification,
    verifyEmail,
    getOrganizationSetup,
    saveOrganizationSetup,
    forgotPassword,
    resetPassword,
    login,
    logout,
    getCurrentUser,
    listSessions,
    revokeOtherSessions,
    revokeSession,
    changePassword,
  };
}
