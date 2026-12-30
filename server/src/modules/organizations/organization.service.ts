import type { Database } from "../../config/database.js";
import { conflict } from "../../common/errors/app-error.js";
import { customRole, memberRole } from "../access/access.service.js";
import type { User } from "../users/user.model.js";
import type { Member, Organization } from "./organization.model.js";
import type { OrganizationDetails, ResourceState } from "./organization.validation.js";
import { enqueueAutomationChanges } from "../workflows/automation.service.js";

export function publicWorkspace(workspace: Pick<Organization, "_id" | "name"> & { state?: Pick<ResourceState, "roles"> }, member: Member) {
  const access = memberRole(member.role);
  if (!access) {
    const custom = customRole(workspace, member.role);
    return { slug: workspace._id, name: workspace.name, role: "custom" as const,
      roleName: custom?.name ?? "Workspace member", permissions: custom?.access ?? {}, readOnly: !Object.values(custom?.access ?? {}).includes("full") };
  }
  return { slug: workspace._id, name: workspace.name, role: access === "finance_viewer" ? "finance" : access,
    roleName: member.role, readOnly: access === "finance_viewer" };
}

export async function hasWorkspaceAccess(db: Database, email: string) {
  const workspace = await db.workspaces.findOne({
    members: { $elemMatch: { email, $or: [{ status: "Active" }, { status: "Pending", expiresAt: { $gt: new Date() } }] } },
  }, { projection: { _id: 1 } });
  return Boolean(workspace);
}

export async function createOwnerWorkspace(db: Database, user: User, details?: OrganizationDetails) {
  const name = details?.company ?? `${user.name} Workspace`;
  const prefix = (details?.company ?? user.name).toLowerCase().replace(/^[^a-z]+/, "").replace(/[^a-z0-9]+/g, "-").slice(0, 48).replace(/-$/, "") || "workspace";
  const state: ResourceState = details ? {
    settings: { version: 1, value: { ...details, email: user.email, logo: details.logo ?? null } },
  } : {};
  await db.workspaces.updateOne({ ownerId: user._id }, { $setOnInsert: {
    _id: `${prefix}-${user._id.slice(0, 8)}`, name, ownerId: user._id, version: 0, teamVersion: 0, state,
    members: [{ id: user._id, name: user.name, email: user.email, userId: user._id, role: "Owner", status: "Active",
      department: "", joinedDate: new Date().toISOString() }], createdAt: new Date(),
  } }, { upsert: true });
}

export async function openWorkspaces(db: Database, user: User, preferred?: string, activate = true) {
  if (activate) {
    const pending = { members: { $elemMatch: { email: user.email, status: "Pending" as const, expiresAt: { $gt: new Date() } } } };
    await db.workspaces.updateMany({ ...pending, "automation.rules": { $not: { $elemMatch: { template: "onboarding", enabled: true } } } },
      { $set: { "members.$[entry].userId": user._id, "members.$[entry].status": "Active", "members.$[entry].joinedDate": new Date().toISOString() },
        $inc: { version: 1, teamVersion: 1 } },
      { arrayFilters: [{ "entry.email": user.email, "entry.status": "Pending", "entry.expiresAt": { $gt: new Date() } }] });
    for await (const candidate of db.workspaces.find(pending, { projection: { _id: 1 } })) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const workspace = await db.workspaces.findOne({ _id: candidate._id, ...pending });
        if (!workspace) break;
        const now = new Date();
        for (const member of workspace.members) {
          if (member.email !== user.email || member.status !== "Pending" || !member.expiresAt || member.expiresAt <= now) continue;
          Object.assign(member, { status: "Active", userId: user._id, joinedDate: now.toISOString() });
        }
        enqueueAutomationChanges(workspace, new Set(["team"]), now);
        const result = await db.workspaces.updateOne({ _id: workspace._id, version: workspace.version },
          { $set: { members: workspace.members, ...(workspace.automation ? { automation: workspace.automation } : {}) },
            $inc: { version: 1, teamVersion: 1 } });
        if (result.modifiedCount) break;
        if (attempt === 3 && await db.workspaces.findOne({ _id: candidate._id, ...pending }, { projection: { _id: 1 } })) {
          throw conflict("Workspace changed while accepting the invitation. Sign in again to retry.");
        }
      }
    }
  }
  const query = { members: { $elemMatch: { email: user.email, userId: user._id, status: "Active" } } };
  const projection = { name: 1, "state.roles": 1, members: { $elemMatch: { userId: user._id, status: "Active" } } };
  let result = await db.workspaces.find(query, { projection }).sort({ _id: 1 }).toArray();
  if (!result.length && activate) {
    await createOwnerWorkspace(db, user);
    result = await db.workspaces.find(query, { projection }).sort({ _id: 1 }).toArray();
  }
  return result.map((row) => publicWorkspace(row, row.members[0])).sort((a, b) => Number(b.slug === preferred) - Number(a.slug === preferred));
}
