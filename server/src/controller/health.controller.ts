import type { RequestHandler } from "express";
import { reply } from "../common/utils/reply.js";
import type { Database } from "../config/database.js";

export const health: RequestHandler = (_req, res) => reply(res, { status: "ok" });

export function readiness(db: Database): RequestHandler {
  return async (_req, res) => {
    await db.db.command({ ping: 1 });
    reply(res, { status: "ready" });
  };
}
