import express, { Router } from "express";
import { authenticate } from "../common/middleware/authenticate.js";
import type { Database } from "../config/database.js";
import type { ServerConfig } from "../config/env.js";
import type { SendMail } from "../infrastructure/email/mailer.js";
import { authRoutes } from "./auth.routes.js";
import { organizationRoutes } from "./organization.routes.js";

export function v1Routes(db: Database, config: ServerConfig, sendMail: SendMail) {
  const router = Router();
  const requireUser = authenticate(db);
  const json = express.json({ limit: "8mb" });
  router.use((req, res, next) => {
    // Receipt payloads are parsed after authorization at the dedicated expense endpoints.
    if (/^\/(?:organizations|workspaces)\/[^/]+\/expense-submissions(?:\/draft)?\/?$/i.test(req.path)) return next();
    return json(req, res, next);
  });
  router.use("/auth", authRoutes(db, config, sendMail, requireUser));
  router.use(["/organizations", "/workspaces"], organizationRoutes(db, config, requireUser, sendMail));
  return router;
}
