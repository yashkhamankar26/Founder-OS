import { createHash } from "node:crypto";
import type { Request, RequestHandler } from "express";
import type { Database, Session } from "../../config/database.ts";
import type { User } from "../../modules/users/user.model.ts";
import { unauthorized } from "../errors/app-error.ts";

export const cookieName = "founder_os_session";
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export function readCookie(req: Request, name: string) {
  return new RegExp(`(?:^|;\\s*)${name}=([\\w-]{43})(?:;|$)`).exec(req.get("cookie") || "")?.[1];
}

declare global {
  namespace Express {
    interface Request {
      auth: { user: User; session: Session };
    }
  }
}

export function authenticate(db: Database): RequestHandler {
  return async (req, _res, next) => {
    const token = readCookie(req, cookieName);
    if (!token) throw unauthorized();
    const session = await db.sessions.findOne({ _id: digest(token), expiresAt: { $gt: new Date() } });
    if (!session) throw unauthorized();
    const user = await db.users.findOne({ _id: session.userId, epoch: session.epoch, verified: true });
    if (!user) throw unauthorized();
    req.auth = { user, session };
    next();
  };
}
