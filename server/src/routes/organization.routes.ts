import { Router, type RequestHandler } from "express";
import { requirePermission } from "../common/middleware/require-permission.js";
import { resolveOrganization } from "../common/middleware/resolve-organization.js";
import type { Database } from "../config/database.js";
import type { ServerConfig } from "../config/env.js";
import { createOrganizationController } from "../controller/organization.controller.js";
import type { SendMail } from "../infrastructure/email/mailer.js";
import { finances, managers, staff } from "../modules/access/access.service.js";
import { mountAccountRoutes } from "./accounts.routes.js";
import { mountExpenseSubmissionRoutes } from "./expense-submission.routes.js";

import { mountWorkflowRoutes } from "./workflows.routes.js";
import { mountAutomationRoutes } from "./automation.routes.js";
import { mountFounderAi } from "../modules/ai/ai-routes.js";
import { mountHr } from "./hr.routes.js";

export function organizationRoutes(db: Database, config: ServerConfig, requireUser: RequestHandler, sendMail: SendMail) {
  const router = Router();
  const controller = createOrganizationController(db, config, sendMail);
  const owner = requirePermission(["owner"]);
  router.use(requireUser);
  router.param("orgId", resolveOrganization(db));

  router.get("/:orgId", controller.getOrganization);
  router.get("/:orgId/access", controller.getAccess);
  router.get("/:orgId/state", controller.getState);
  router.get("/:orgId/logo", controller.getLogo);
  router.get("/:orgId/records/:resource", controller.getRecords);
  router.patch("/:orgId/state", controller.patchState);

  router.get("/:orgId/notifications", owner, controller.listNotifications);
  router.patch("/:orgId/notifications/read", owner, controller.readNotifications);
  router.get("/:orgId/notifications/:id/receipt", owner, controller.downloadNotificationReceipt);
  router.post("/:orgId/notifications/:id/review", owner, controller.reviewNotification);

  router.get("/:orgId/reports/:id/download", requirePermission(staff, { module: "reports", mode: "read" }), controller.downloadReport);
  router.post("/:orgId/invoices/:id/reminder", requirePermission(finances, { module: "invoices", mode: "write" }), controller.remindInvoice);
  router.post("/:orgId/team/:id/resend", requirePermission(managers, { module: "team", mode: "write" }), controller.resendTeamInvitation);
  mountExpenseSubmissionRoutes(router, db, config, sendMail);
  mountAccountRoutes(router, db);
  mountWorkflowRoutes(router, db, config, sendMail);
  mountAutomationRoutes(router, db);
  mountFounderAi(router, db, config, sendMail);
  mountHr(router, db, config, sendMail);

  return router;
}
