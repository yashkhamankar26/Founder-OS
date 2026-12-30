import type { Router } from "express";
import type { Database } from "../config/database.js";
import type { ServerConfig } from "../config/env.js";
import { createWorkflowController } from "../controller/workflows.controller.js";
import type { SendMail } from "../infrastructure/email/mailer.js";

export function mountWorkflowRoutes(router: Router, db: Database, config: ServerConfig, sendMail: SendMail) {
  const controller = createWorkflowController(db, config, sendMail);
  router.get("/:orgId/workflows", controller.view);
  router.get("/:orgId/workflows/ageing", controller.ageing);
  router.post("/:orgId/workflows/actions", controller.action);
  router.post("/:orgId/workflows/reminders/review", controller.review);
  router.post("/:orgId/workflows/imports/preview", controller.preview);
  router.post("/:orgId/workflows/imports/commit", controller.commit);
}
