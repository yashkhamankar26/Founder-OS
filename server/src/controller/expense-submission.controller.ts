import type { RequestHandler } from "express";
import { z } from "zod";
import { conflict, denied, missing } from "../common/errors/app-error.ts";
import { parse } from "../common/middleware/validate-request.ts";
import { reply } from "../common/utils/reply.ts";
import type { Database } from "../config/database.ts";
import type { ServerConfig } from "../config/env.ts";
import type { SendMail } from "../infrastructure/email/mailer.ts";
import { allowsResource, memberRole } from "../modules/access/access.service.ts";
import { resources } from "../modules/organizations/organization.validation.ts";
import { readExpenseReceipt } from "../modules/expenses/expense-receipts.service.ts";
import { scopedExpenses } from "../modules/expenses/expenses.service.ts";
import { updateState } from "../modules/organizations/organization-state.service.ts";
import type { Member, Organization } from "../modules/organizations/organization.model.ts";
import { employeeInbox } from "../modules/notifications/employee-inbox.service.ts";
import { settledExpensePayment } from "../modules/workflows/financial-position.ts";
import {
  saveExpenseDraft,
  submitEmployeeExpense,
  viewExpenseDraft,
} from "../modules/expenses/expense-submission.service.ts";
import { draftInput, submissionInput } from "../modules/expenses/expense-submission.validation.ts";

export function createExpenseSubmissionController(db: Database, config: ServerConfig, sendMail: SendMail) {
  const getDraft: RequestHandler = (req, res) => {
    reply(res, viewExpenseDraft(req.workspace, req.member));
  };

  const saveDraft: RequestHandler = async (req, res) => {
    reply(
      res,
      await saveExpenseDraft(
        db,
        req.workspace,
        req.member,
        parse(draftInput, req.body),
      ),
    );
  };

  const submitExpense: RequestHandler = async (req, res) => {
    reply(
      res,
      await submitEmployeeExpense(
        db,
        config,
        sendMail,
        req.workspace,
        req.member,
        parse(submissionInput, req.body),
      ),
      201,
    );
  };

  const downloadReceipt: RequestHandler<{ orgId: string; id: string }> = async (req, res) => {
    const { workspace, member } = req;
    if (!allowsResource(workspace, member, "expenses", resources.expenses, "read")) throw denied();
    const expense = workspace.state.expenses?.value.find(
      (row) => String(row.id) === req.params.id,
    );
    if (
      !expense ||
      (memberRole(member.role) === "employee" &&
        expense.createdBy !== member.userId)
    )
      throw missing();
    const receipt = await readExpenseReceipt(db, workspace._id, expense);
    res
      .attachment(receipt.name)
      .type(receipt.contentType)
      .send(receipt.bytes);
  };

  const withdrawExpense: RequestHandler<{ orgId: string; id: string }> = async (req, res) => {
    const { workspace, member } = req;
    if (!allowsResource(workspace, member, "expenses", resources.expenses, "write")) throw denied();
    const expenses = workspace.state.expenses;
    const expense = expenses?.value.find((row) => String(row.id) === req.params.id && row.createdBy === member.userId);
    if (!expenses || !expense) throw missing();
    if (expense.status !== "Pending") throw conflict("Only pending expenses can be withdrawn.");
    await updateState(db, config, sendMail, workspace, member, [{
      resource: "expenses",
      version: expenses.version,
      value: scopedExpenses(expenses.value.filter((row) => row !== expense), member, "employee"),
    }]);
    reply(res, { id: expense.id });
  };

  const listReimbursements: RequestHandler = (req, res) => {
    const { workspace, member } = req;
    if (!allowsResource(workspace, member, "expenses", resources.expenses, "read")) throw denied();
    const claims = scopedExpenses(workspace.state.expenses?.value ?? [], member, "employee");
    reply(res, { claims: claims.filter((claim) => claim.status === "Approved" && claim.reimbursable).map((claim) => {
      const reimbursement = settledExpensePayment(claim, workspace.state.transactions?.value ?? []);
      return reimbursement ? { ...claim, reimbursement } : claim;
    }) });
  };

  const getNotifications: RequestHandler = (req, res) => {
    const { workspace, member } = req;
    if (!allowsResource(workspace, member, "expenses", resources.expenses, "read")) throw denied();
    reply(res, { items: employeeInbox(workspace, member) });
  };

  const markNotificationsRead: RequestHandler = async (req, res) => {
    const { workspace, member } = req;
    if (!allowsResource(workspace, member, "expenses", resources.expenses, "read")) throw denied();
    const { ids } = parse(z.object({ ids: z.array(z.string().max(512)).max(100).optional() }).strict(), req.body);
    const selected = ids && new Set(ids);
    const items = employeeInbox(workspace, member);
    const readIds = items.filter((item) => item.read || !selected || selected.has(item.id)).map((item) => item.id);
    if (readIds.length !== items.filter((item) => item.read).length) {
      const saved = await db.workspaces.updateOne(
        { _id: workspace._id, version: workspace.version, "members.id": member.id },
        { $set: { "members.$.employeeNotificationReadIds": readIds }, $inc: { version: 1 } },
      );
      if (!saved.modifiedCount) throw conflict("Notifications changed. Refresh and try again.");
      member.employeeNotificationReadIds = readIds;
    }
    reply(res, { items: employeeInbox(workspace, member) });
  };

  function profileView(workspace: Organization, member: Member) {
    const personal = member.personal?.profile?.value as Record<string, unknown> | null | undefined;
    return {
      name: member.name, email: member.email, role: member.role, status: member.status,
      title: member.title, department: member.department, joinedDate: member.joinedDate,
      phone: typeof personal?.phone === "string" ? personal.phone : member.phone ?? "",
      location: typeof personal?.location === "string" ? personal.location : "",
      workspace: workspace.name,
      canReadExpenses: allowsResource(workspace, member, "expenses", resources.expenses, "read"),
      canSubmitExpenses: allowsResource(workspace, member, "expenses", resources.expenses, "write"),
    };
  }

  const getEmployeeProfile: RequestHandler = (req, res) => {
    reply(res, profileView(req.workspace, req.member));
  };

  const saveEmployeeProfile: RequestHandler = async (req, res) => {
    const { workspace, member } = req;
    const fields = parse(z.object({
      phone: z.string().trim().max(30).regex(/^[+0-9 ().-]*$/),
      location: z.string().trim().max(120),
    }).strict(), req.body);
    const profile = member.personal?.profile;
    await updateState(db, config, sendMail, workspace, member, [{
      resource: "profile", version: profile?.version ?? 0,
      value: { ...(profile?.value ?? {}), ...fields },
    }]);
    reply(res, profileView(workspace, member));
  };

  return {
    getEmployeeProfile,
    saveEmployeeProfile,
    getNotifications,
    markNotificationsRead,
    listReimbursements,
    withdrawExpense,
    getDraft,
    saveDraft,
    submitExpense,
    downloadReceipt,
  };
}
