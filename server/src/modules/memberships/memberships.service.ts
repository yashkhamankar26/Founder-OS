import { isDeepStrictEqual } from "node:util";
import type { Database } from "../../config/database.js";
import type { ServerConfig } from "../../config/env.js";
import type { SendMail } from "../../infrastructure/email/mailer.js";
import { bad, conflict, denied, missing } from "../../common/errors/app-error.js";
import { canManageAssignment, memberRole, resolveRoleInput, roleAssignment, roleLabel } from "../access/access.service.js";
import type { Member, Organization } from "../organizations/organization.model.js";
import type { MemberInput } from "./memberships.validation.js";

function invitationDate(member: Member) {
  if (member.invitedAt || member.lastInviteAt) return member.invitedAt ?? member.lastInviteAt;
  const days = Number.parseInt(member.expiry ?? "", 10);
  if (member.expiresAt && Number.isFinite(days)) return new Date(+member.expiresAt - days * 86400000);
}

export const memberLabel = (workspace: Organization, member: Member) => ({
  id: member.id,
  name: member.name,
  email: member.email,
  role: roleLabel(workspace, member.role),
  roleId: roleAssignment(workspace, member.role)?.id,
  status: member.status,
  department: member.department || "",
  title: member.title,
  phone: member.phone,
  employeeId: member.employeeId,
  lastActive: member.status === "Pending" ? "Invited" : member.lastActive || "—",
  activities: member.activities ?? [],
  scope: member.scope,
  expiry: member.expiry,
  invitedAt: invitationDate(member)?.toISOString(),
  joinedDate: member.joinedDate,
});

export function updateTeam(records: MemberInput[], workspace: Organization, actor: Member, previousWorkspace = workspace) {
  const prior = new Map(workspace.members.map((member) => [member.id, member]));
  const invites: Member[] = [];
  const rows = records.map((record): Member => {
    const email = record.email.toLowerCase();
    const old = prior.get(record.id);
    if (old) {
      const { invitedAt: _savedDate, roleId: _savedRole, ...saved } = memberLabel(previousWorkspace, old);
      const { invitedAt: _submittedDate, roleId: _submittedRole, ...submitted } = record;
      if (isDeepStrictEqual(Object.fromEntries(Object.entries(saved).filter(([, value]) => value !== undefined)), submitted)) return old;
    }
    if (old && memberRole(old.role) === "owner") return old;
    const role = old && record.role === roleLabel(previousWorkspace, old.role) && roleAssignment(workspace, old.role)
      ? old.role
      : resolveRoleInput(workspace, record.role);
    if (!role || !canManageAssignment(workspace, actor, role) || (old && !canChangeMember(workspace, actor, old))) throw denied();
    if (old && email !== old.email) throw bad("An invitation or member email cannot be reassigned. Send a new invitation.");
    if (old?.status === "Pending" && record.status !== "Pending") throw bad("The invitee must confirm their email before joining.");
    const profile = { name: record.name, title: String(record.title ?? "").slice(0, 120),
      department: String(record.department ?? "").slice(0, 120), phone: String(record.phone ?? "").slice(0, 50),
      employeeId: String(record.employeeId ?? "").slice(0, 80), scope: String(record.scope ?? "").slice(0, 120),
      activities: Array.isArray(record.activities) ? record.activities.slice(0, 50) : undefined };
    if (old) return { ...old, ...profile, role, status: record.status === "Pending" ? old.status : record.status };
    const requestedExpiry = Number.parseInt(String(record.expiry), 10);
    const expiry = [1, 3, 7, 14, 30].includes(requestedExpiry) ? requestedExpiry : 7;
    const invitedAt = new Date();
    const member: Member = { ...profile, id: record.id, email, role, expiry: `${expiry} days`,
      status: "Pending", invitedAt, expiresAt: new Date(+invitedAt + expiry * 86400000) };
    invites.push(member);
    return member;
  });
  for (const old of workspace.members) {
    if (rows.some((row) => row.id === old.id)) continue;
    if (!canChangeMember(workspace, actor, old)) throw denied();
  }
  if (new Set(rows.map((row) => row.email)).size !== rows.length) throw conflict("That email already belongs to this workspace.");
  return { rows, invites };
}

function canChangeMember(workspace: Organization, actor: Member, target: Member) {
  if (target.role === "HR Manager" && memberRole(actor.role) !== "owner") return false;
  if (actor.id === target.id || memberRole(target.role) === "owner") return false;
  return memberRole(actor.role) === "owner" || canManageAssignment(workspace, actor, target.role);
}

export async function emailInvitation(config: ServerConfig, sendMail: SendMail, workspace: Organization, member: Member) {
  const registerUrl = new URL("/register", config.CLIENT_ORIGIN);
  registerUrl.searchParams.set("workspace", workspace._id);
  const loginUrl = new URL(registerUrl);
  loginUrl.pathname = "/login";
  await sendMail(member.email, `Invitation to ${workspace.name}`,
    `You've been invited to ${workspace.name} as ${roleLabel(workspace, member.role)}. Use ${member.email} to join.\n\nCreate your account:\n${registerUrl}\n\nAlready have an account? Sign in:\n${loginUrl}\n\nYou must verify the invited address to join.`);
}

export async function resendInvitation(db: Database, config: ServerConfig, sendMail: SendMail, workspace: Organization, actor: Member, id: string) {
  const invitee = workspace.members.find((row) => String(row.id) === id && row.status === "Pending");
  if (!invitee) throw missing();
  if (!canChangeMember(workspace, actor, invitee)) throw denied();
  const now = new Date();
  const reserved = await db.workspaces.updateOne({ _id: workspace._id, version: workspace.version, members: {
    $elemMatch: { id: invitee.id, status: "Pending", $or: [{ lastInviteAt: { $exists: false } }, { lastInviteAt: { $lte: new Date(+now - 60000) } }] },
  } }, { $set: {
    "members.$.invitedAt": invitationDate(invitee) ?? now,
    "members.$.expiresAt": new Date(+now + 7 * 86400000),
    "members.$.lastInviteAt": now,
  }, $inc: { version: 1 } });
  if (!reserved.modifiedCount) throw conflict("Wait a minute before resending this invitation.");
  await emailInvitation(config, sendMail, workspace, invitee);
}
