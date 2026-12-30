import type { RequestHandler } from "express";
import { conflict, denied, missing } from "../common/errors/app-error.js";
import { parse } from "../common/middleware/validate-request.js";
import { reply } from "../common/utils/reply.js";
import type { Database } from "../config/database.js";
import type { ServerConfig } from "../config/env.js";
import type { SendMail } from "../infrastructure/email/mailer.js";
import { allowsResource } from "../modules/access/access.service.js";
import { readExpenseReceipt } from "../modules/expenses/expense-receipts.service.js";
import { resendInvitation } from "../modules/memberships/memberships.service.js";
import { addReadNotifications, markOwnerNotificationsRead, notificationExpense, ownerInbox } from "../modules/notifications/owner-inbox.service.js";
import { ownerNotificationId, ownerNotificationReview, ownerNotificationsRead } from "../modules/notifications/notifications.validation.js";
import { describeAccess, updateState, viewResource, workspaceSnapshot } from "../modules/organizations/organization-state.service.js";
import { publicWorkspace } from "../modules/organizations/organization.service.js";
import { organizationLogo, patchInput, resourceKey, resources } from "../modules/organizations/organization.validation.js";
import { canUseReport, reportCsv } from "../modules/reports/reports.service.js";

export function createOrganizationController(db: Database, config: ServerConfig, sendMail: SendMail) {
  const getOrganization: RequestHandler = (req, res) => {
    reply(res, publicWorkspace(req.workspace, req.member));
  };

  const getAccess: RequestHandler = (req, res) => {
    reply(res, describeAccess(req.workspace, req.member));
  };

  const getState: RequestHandler = (req, res) => {
    reply(res, workspaceSnapshot(req.workspace, req.member));
  };

  const getLogo: RequestHandler = (req, res) => {
    const logo = req.workspace.state.settings?.value?.logo;
    const match = typeof logo === "string" && logo.match(organizationLogo);
    if (!match) throw missing();
    const [, type, data] = match;
    res.type(type).send(Buffer.from(data, "base64"));
  };

  const getRecords: RequestHandler<{ orgId: string; resource: string }> = (req, res) => {
    const key = parse(resourceKey, req.params.resource);
    if (!allowsResource(req.workspace, req.member, key, resources[key], "read")) throw denied();
    reply(res, viewResource(req.workspace, req.member, key));
  };

  const patchState: RequestHandler = async (req, res) => {
    const { changes } = parse(patchInput, req.body);
    reply(res, await updateState(db, config, sendMail, req.workspace, req.member, changes));
  };

  const listNotifications: RequestHandler = (req, res) => {
    reply(res, ownerInbox(req.workspace, req.member));
  };

  const readNotifications: RequestHandler = async (req, res) => {
    const { ids } = parse(ownerNotificationsRead, req.body);
    reply(res, await markOwnerNotificationsRead(db, req.workspace, req.member, ids));
  };

  const downloadNotificationReceipt: RequestHandler<{ orgId: string; id: string }> = async (req, res) => {
    const expense = notificationExpense(req.workspace, req.member, parse(ownerNotificationId, req.params.id));
    const receipt = await readExpenseReceipt(db, req.workspace._id, expense);
    res.attachment(receipt.name).type("application/octet-stream").send(receipt.bytes);
  };

  const reviewNotification: RequestHandler<{ orgId: string; id: string }> = async (req, res) => {
    const id = parse(ownerNotificationId, req.params.id);
    const review = parse(ownerNotificationReview, req.body);
    const { workspace, member } = req;
    const expense = notificationExpense(workspace, member, id);
    const expenses = workspace.state.expenses;
    if (!expenses || expense.status !== "Pending") throw conflict("This expense has already been reviewed.");

    const event = review.status === "Approved"
      ? "Approved by Workspace Owner"
      : `Rejected by Workspace Owner: ${review.reason}`;
    const history = Array.isArray(expense.approvalTrail) ? expense.approvalTrail : [];
    const updated = {
      ...expense,
      status: review.status,
      approvalTrail: [{ event, by: member.name, at: new Date().toISOString() }, ...history],
    };
    addReadNotifications(workspace, member, [id]);
    await updateState(db, config, sendMail, workspace, member, [{
      resource: "expenses",
      version: expenses.version,
      value: expenses.value.map((row) => row.id === expense.id ? updated : row),
    }]);
    reply(res, ownerInbox(workspace, member));
  };

  const downloadReport: RequestHandler<{ orgId: string; id: string }> = (req, res) => {
    const report = req.workspace.state.reports?.value.find((row) => String(row.id) === req.params.id);
    if (!report) throw missing();
    if (!canUseReport(req.workspace, req.member, report, "read")) throw denied();
    if (report.status !== "Ready") throw conflict("Generate this report before downloading it.");
    const name = report.name.toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 100) || "report";
    res.attachment(name + ".csv").type("text/csv").send(reportCsv(req.workspace, report));
  };

  const remindInvoice: RequestHandler<{ orgId: string; id: string }> = (req) => {
    if (!req.workspace.state.invoices?.value.some(({ id }) => String(id) === req.params.id)) throw missing();
    throw conflict("Review and send payment reminders from Collections.");
  };

  const resendTeamInvitation: RequestHandler<{ orgId: string; id: string }> = async (req, res) => {
    await resendInvitation(db, config, sendMail, req.workspace, req.member, req.params.id);
    reply(res, { sent: true });
  };

  return {
    getOrganization,
    getAccess,
    getState,
    getLogo,
    getRecords,
    patchState,
    listNotifications,
    readNotifications,
    downloadNotificationReceipt,
    reviewNotification,
    downloadReport,
    remindInvoice,
    resendTeamInvitation,
  };
}
