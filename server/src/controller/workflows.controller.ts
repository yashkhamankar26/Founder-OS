import { z } from "zod";
import type { RequestHandler } from "express";
import { bad, denied } from "../common/errors/app-error.ts";
import { parse } from "../common/middleware/validate-request.ts";
import { reply } from "../common/utils/reply.ts";
import { todayInWorkspace } from "../common/utils/workspace-date.ts";
import type { Database } from "../config/database.ts";
import type { ServerConfig } from "../config/env.ts";
import type { SendMail } from "../infrastructure/email/mailer.ts";
import { allowsResource } from "../modules/access/access.service.ts";
import { reportCsv } from "../modules/reports/reports.service.ts";
import { resources } from "../modules/organizations/organization.validation.ts";
import { commitImport, prepareImport } from "../modules/workflows/workflow-imports.ts";
import { applyWorkflow, reviewReminder, workflowView } from "../modules/workflows/workflow.service.ts";
import { importInput, reminderDraft, workflowAction } from "../modules/workflows/workflow.validation.ts";

const viewQuery = z.object({ cutoff: z.iso.date().optional(), days: z.coerce.number().int().min(1).max(366).default(30) });

export function createWorkflowController(db: Database, config: ServerConfig, sendMail: SendMail) {
  const view: RequestHandler = (req, res) => {
    const { workspace, member } = req;
    if (!allowsResource(workspace, member, "invoices", resources.invoices, "read") &&
        !allowsResource(workspace, member, "accounts", resources.accounts, "read")) throw denied();
    const { cutoff, days } = parse(viewQuery, req.query);
    const today = todayInWorkspace();
    if (cutoff && cutoff > today) throw bad("Choose an ageing cutoff of today or earlier.");
    reply(res, workflowView(workspace, member, config, cutoff ?? today, days));
  };
  const action: RequestHandler = async (req, res) => {
    await applyWorkflow(db, config, sendMail, req.workspace, req.member, parse(workflowAction, req.body));
    reply(res, { saved: true });
  };
  const preview: RequestHandler = (req, res) => {
    const { rows } = prepareImport(req.workspace, req.member, parse(importInput, req.body));
    reply(res, { rows });
  };
  const commit: RequestHandler = async (req, res) => {
    reply(res, await commitImport(db, config, sendMail, req.workspace, req.member, parse(importInput, req.body)));
  };
  const review: RequestHandler = (req, res) => {
    reply(res, reviewReminder(config, req.workspace, req.member, parse(reminderDraft, req.body)));
  };
  const ageing: RequestHandler = (req, res) => {
    if (!allowsResource(req.workspace, req.member, "invoices", resources.invoices, "read")) throw denied();
    const today = todayInWorkspace();
    const { cutoff } = parse(viewQuery, req.query);
    if (cutoff && cutoff > today) throw bad("Choose an ageing cutoff of today or earlier.");
    res.attachment("receivables-ageing.csv").type("text/csv").send(reportCsv(req.workspace, {
      id: "ageing", name: "Receivables ageing", category: "Receivables ageing", status: "Ready", to: cutoff ?? today,
    }));
  };
  return { view, action, preview, commit, review, ageing };
}
