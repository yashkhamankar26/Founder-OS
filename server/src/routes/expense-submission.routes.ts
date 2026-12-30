import express, { type Router } from "express";
import { requirePermission } from "../common/middleware/require-permission.js";
import type { Database } from "../config/database.js";
import type { ServerConfig } from "../config/env.js";
import { createExpenseSubmissionController } from "../controller/expense-submission.controller.js";
import type { SendMail } from "../infrastructure/email/mailer.js";
import { expenseSubmissionJsonLimit } from "../modules/expenses/expense-submission.validation.js";

export function mountExpenseSubmissionRoutes(
  router: Router,
  db: Database,
  config: ServerConfig,
  sendMail: SendMail,
) {
  const controller = createExpenseSubmissionController(db, config, sendMail);
  const employee = requirePermission(["employee"]);
  const attachmentJson = express.json({ limit: expenseSubmissionJsonLimit });

  router.get("/:orgId/expense-submissions/draft", employee, controller.getDraft);
  router.patch("/:orgId/expense-submissions/draft", employee, attachmentJson, controller.saveDraft);
  router.post("/:orgId/expense-submissions", employee, attachmentJson, controller.submitExpense);
  router.get("/:orgId/expenses/:id/receipt", controller.downloadReceipt);
  router.post("/:orgId/expenses/:id/withdraw", employee, controller.withdrawExpense);
  router.get("/:orgId/expense-reimbursements", employee, controller.listReimbursements);
  router.get("/:orgId/employee-notifications", employee, controller.getNotifications);
  router.patch("/:orgId/employee-notifications/read", employee, controller.markNotificationsRead);
  router.get("/:orgId/employee-profile", employee, controller.getEmployeeProfile);
  router.patch("/:orgId/employee-profile", employee, controller.saveEmployeeProfile);
}
