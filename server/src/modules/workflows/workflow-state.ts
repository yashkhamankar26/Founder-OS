import { randomUUID } from "node:crypto";
import { BSON } from "mongodb";
import { conflict, HttpError } from "../../common/errors/app-error.ts";
import type { Database } from "../../config/database.ts";
import type { Member, Organization } from "../organizations/organization.model.ts";
import type { WorkflowState } from "./workflow.validation.ts";

export function workflow(workspace: Organization) {
  return workspace.workflow ??= { setup: {}, obligations: [], scenarios: [], followUps: [], reminders: [], payments: [], imports: [], activity: [] };
}
export function addActivity(state: WorkflowState, member: Member, text: string, invoiceId?: string) {
  state.activity.unshift({ id: randomUUID(), actor: member.name, text, at: new Date().toISOString(), ...(invoiceId ? { invoiceId } : {}) });
}

export async function saveWorkflow(db: Database, workspace: Organization) {
  if (BSON.calculateObjectSize(workspace) > 12 * 1024 * 1024) throw new HttpError(413, "WORKSPACE_LIMIT", "This workspace reached its storage limit.");
  const result = await db.workspaces.replaceOne({ _id: workspace._id, version: workspace.version }, { ...workspace, version: workspace.version + 1 });
  if (!result.modifiedCount) throw conflict("This workspace changed. Refresh and retry.");
  workspace.version++;
}
