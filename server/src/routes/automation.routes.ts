import type { Router } from "express";
import type { Database } from "../config/database.ts";
import { bad, denied } from "../common/errors/app-error.ts";
import { parse } from "../common/middleware/validate-request.ts";
import { reply } from "../common/utils/reply.ts";
import { memberRole } from "../modules/access/access.service.ts";
import { automationProjection, automationInbox, completeOnboardingItem, saveAutomationRule } from "../modules/workflows/automation.service.ts";
import { automationSettings, type Rule } from "../modules/workflows/automation.validation.ts";

export function mountAutomationRoutes(router: Router, db: Database) {
  router.get("/:orgId/automations", async (req, res) => {
    const { workspace, member } = req;
    const state = workspace.automation;
    const owner = memberRole(member.role) === "owner";
    const now = new Date();
    const items = automationInbox(workspace, member, now);
    const heartbeat = owner ? await db.db.collection<{ _id: string; at: string }>("workerHealth").findOne({ _id: "automation" }) : null;
    const runs = state?.runs ?? [];
    reply(res, {
      owner, items,
      ...(owner ? {
        rules: state?.rules ?? [],
        runs: (state?.runs ?? []).slice(-100).reverse().map(({ id, template, version, status, attempts, result, finishedAt }) =>
          ({ id, template, version, status, attempts, result, finishedAt })),
        workerAt: heartbeat?.at ?? null,
        workerOnline: heartbeat ? now.getTime() - Date.parse(heartbeat.at) < 60_000 : false,
        recentRunCount: runs.filter((run) => Date.parse(run.dueAt) >= now.getTime() - 30 * 86_400_000).length,
        failedRunCount: runs.filter((run) => run.status === "Failed").length,
        members: workspace.members.filter((row) => row.status === "Active" && row.userId).map(({ id, name }) => ({ id: String(id), name })),
      } : {}),
    });
  });

  for (const preview of [false, true]) router.post("/:orgId/automations/" + (preview ? "preview" : "rules"), async (req, res) => {
    const { workspace, member } = req;
    if (memberRole(member.role) !== "owner") throw denied();
    const settings = parse(automationSettings, req.body);
    for (const id of [settings.assignee, settings.fallback]) {
      if (id && !workspace.members.some((row) => String(row.id) === id && row.status === "Active" && row.userId)) throw bad("Select an active workspace member.");
    }
    const state = workspace.automation ?? { rules: [], runs: [], items: [] };
    const current = state.rules.find((rule) => rule.template === settings.template);
    const now = new Date();
    const rule: Rule = {
      ...settings,
      version: (current?.version ?? 0) + 1,
      creator: String(member.id),
      activatedAt: current?.enabled && settings.enabled ? current.activatedAt : now.toISOString(),
    };
    if (preview) {
      // Preview may evaluate historical records without activating the rule.
      const result = automationProjection(workspace, { ...rule, activatedAt: workspace.createdAt.toISOString() }, now);
      reply(res, { items: result.rows, report: result.report?.name });
      return;
    }
    await saveAutomationRule(db, workspace, member, settings);
    reply(res, { saved: true });
  });

  router.post("/:orgId/automations/items/:id/complete", async (req, res) => {
    const { workspace, member } = req;
    await completeOnboardingItem(db, workspace, member, req.params.id);
    reply(res, { saved: true });
  });
}
