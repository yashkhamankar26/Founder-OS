import type { Database } from "../config/database.js";
import type { SendMail } from "../infrastructure/email/mailer.js";
import { todayInWorkspace } from "../common/utils/workspace-date.js";
import { allowsAction, finances, staff } from "../modules/access/access.service.js";
import { emptyLedger } from "../modules/accounts/accounts.validation.js";
import { canUseReport, reportCsv } from "../modules/reports/reports.service.js";
import { postTransfer } from "../modules/transactions/transactions.service.js";

import { runFollowUps } from "../modules/workflows/workflow.service.js";

async function runTransfers(db: Database, now: Date) {
  const today = todayInWorkspace(now);
  const jobs = db.workspaces.find({
    "state.scheduledTransfers.value": {
      $elemMatch: { status: "Scheduled", date: { $lte: today } },
    },
  });
  for await (const workspace of jobs) {
    const schedules = workspace.state.scheduledTransfers;
    if (!schedules) continue;
    const accountState = workspace.state.accounts;
    let balances = accountState?.value ?? emptyLedger;
    const updated = schedules.value.map((transfer) => {
      if (transfer.status !== "Scheduled" || transfer.date > today)
        return transfer;
      const requestedBy = workspace.members.find(
        (member) =>
          member.id === transfer.requestedBy && member.status === "Active",
      );
      if (!requestedBy || !allowsAction(workspace, requestedBy, finances, { module: "finances", mode: "write" }))
        return {
          ...transfer,
          status: "Failed",
          reason: "Workspace access changed.",
        };
      try {
        balances = postTransfer(balances, transfer, requestedBy.name);
        return {
          ...transfer,
          status: "Completed",
          completedAt: now.toISOString(),
        };
      } catch (failure) {
        return {
          ...transfer,
          status: "Failed",
          reason:
            failure instanceof Error ? failure.message : "The transfer failed.",
        };
      }
    });
    await db.workspaces.updateOne(
      { _id: workspace._id, version: workspace.version },
      {
        $set: {
          "state.scheduledTransfers": {
            value: updated,
            version: schedules.version + 1,
          },
          "state.accounts": {
            value: balances,
            version: (accountState?.version ?? 0) + 1,
          },
        },
        $inc: { version: 1 },
      },
    );
  }
}

function nextReportRun(
  scheduledFor: string,
  schedule: string | undefined,
  now: Date,
) {
  const next = new Date(scheduledFor);
  do {
    if (schedule === "Weekly") next.setUTCDate(next.getUTCDate() + 7);
    else
      next.setUTCMonth(
        next.getUTCMonth() + (schedule === "Quarterly" ? 3 : 1),
        1,
      );
  } while (next <= now);
  return next.toISOString();
}

async function runReports(db: Database, sendMail: SendMail, now: Date) {
  const due = now.toISOString();
  const jobs = db.workspaces.find({
    "state.reports.value": {
      $elemMatch: { scheduleState: "Active", nextRunAt: { $lte: due } },
    },
  });
  for await (const workspace of jobs) {
    const reportState = workspace.state.reports;
    if (!reportState) continue;
    const report = reportState.value.find(
      (row) =>
        row.scheduleState === "Active" && row.nextRunAt && row.nextRunAt <= due,
    );
    if (!report?.nextRunAt) continue;
    const owner = workspace.members.find(
      (member) =>
        member.id === report.requestedBy &&
        member.status === "Active" &&
        allowsAction(workspace, member, staff, { module: "reports", mode: "write" }) &&
        canUseReport(workspace, member, report, "write"),
    );
    const to = todayInWorkspace(now);
    const start = new Date(now);
    if (report.schedule === "Weekly") start.setUTCDate(start.getUTCDate() - 7);
    else
      start.setUTCMonth(
        start.getUTCMonth() - (report.schedule === "Quarterly" ? 3 : 1),
        1,
      );
    const from = todayInWorkspace(start);
    const nextRunAt = nextReportRun(report.nextRunAt, report.schedule, now);
    const generated = {
      ...report,
      nextRunAt,
      from,
      to,
      generatedOn: to,
      format: "CSV",
      status: owner ? ("Ready" as const) : ("Failed" as const),
    };
    const values = reportState.value.map((row) =>
      row.id === report.id ? generated : row,
    );
    const claimed = await db.workspaces.updateOne(
      { _id: workspace._id, version: workspace.version },
      {
        $set: {
          "state.reports": { value: values, version: reportState.version + 1 },
        },
        $inc: { version: 1 },
      },
    );
    if (!claimed.modifiedCount || !owner) continue;
    const recipients = workspace.members.filter(
      (member) =>
        member.status === "Active" &&
        allowsAction(workspace, member, staff, { module: "reports", mode: "read" }) &&
        canUseReport(workspace, member, generated, "read") &&
        report.recipients?.includes(member.email),
    );
    const toList = recipients.length ? recipients : [owner];
    const attachments = [
      {
        filename: "founder-os-report.csv",
        content: reportCsv(workspace, generated),
        contentType: "text/csv",
      },
    ];
    await Promise.allSettled(
      toList.map((member) =>
        sendMail(
          member.email,
          report.name,
          `Your Founder OS report for ${from} to ${to} is attached.`,
          attachments,
        ),
      ),
    );
  }
}

export async function runScheduledWork(
  db: Database,
  sendMail: SendMail,
  now = new Date(),
) {
  await runTransfers(db, now);
  await runReports(db, sendMail, now);
  await runFollowUps(db, now);
}

export function startWorker(db: Database, sendMail: SendMail) {
  let running = false;
  const job = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await runScheduledWork(db, sendMail);
    } catch (error) {
      console.error(
        "Scheduled work failed",
        error instanceof Error ? error.name : "Unknown error",
      );
    } finally {
      running = false;
    }
  }, 15000);
  job.unref();
  return () => clearInterval(job);
}
