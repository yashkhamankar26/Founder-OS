import { randomUUID } from "node:crypto";
import { mountDocuments } from "./hr-documents.ts";
import type { Router } from "express";
import { z } from "zod";
import type { Database } from "../config/database.ts";
import type { ServerConfig } from "../config/env.ts";
import type { SendMail } from "../infrastructure/email/mailer.ts";
import { bad, conflict, denied, missing } from "../common/errors/app-error.ts";
import { parse } from "../common/middleware/validate-request.ts";
import { reply } from "../common/utils/reply.ts";
import { todayInWorkspace } from "../common/utils/workspace-date.ts";
import { title } from "../common/utils/record-validation.ts";
import { emailInvitation, memberLabel, updateTeam } from "../modules/memberships/memberships.service.ts";
import { enqueueAutomationChanges } from "../modules/workflows/automation.service.ts";

const entry = z.strictObject({
  kind: z.enum(["attendance", "leave", "correction", "onboarding", "probation", "payroll", "position", "announcement", "shift"]),
  day: z.iso.date(), employee: z.string().max(120).optional(), detail: title,
  presence: z.enum(["Present", "Absent", "On Leave"]).optional(),
});
export type HrRecord = z.output<typeof entry> & { id: string; status: string; actor: string; at?: string };
const short = z.string().trim().max(120);
const profile = z.strictObject({
  name: title, employeeId: short, department: short, title: short, phone: short, location: short,
  employment: short, office: short, manager: short, cycle: short,
  managerId: short.optional(),
  probationPeriod: short.optional(), confirmationDate: z.union([z.iso.date(), z.literal("")]).optional(), workMode: short.optional(),
  leave: z.number().int().min(0).max(366).nullable(),
  salary: z.number().min(0).max(1e12).nullable(), rating: z.number().min(0).max(5).nullable(),
  nextPay: z.union([z.iso.date(), z.literal("")]), lastReview: z.union([z.iso.date(), z.literal("")]),
  nextReview: z.union([z.iso.date(), z.literal("")]),
  documents: z.array(z.strictObject({ name: title, verified: z.boolean() })).max(100),
  assets: z.array(title).max(100),
});
export type HrProfile = z.output<typeof profile>;
const invitation = z.strictObject({ name: title, email: z.email(), department: short });
const input = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("designation"), previous: short, name: title.max(120), department: short,
    description: z.string().trim().max(250), level: z.enum(["L1 · Junior", "L2 · Mid", "L3 · Senior", "L4 · Lead", "L5 · Executive", ""]), active: z.boolean() }),
  z.strictObject({ action: z.literal("department"), previous: short, name: title.max(120), description: z.string().trim().max(250), head: short, archived: z.boolean() }),
  z.strictObject({ action: z.literal("reporting"), employee: title, managerId: short }),
  z.strictObject({ action: z.literal("record"), entry }),
  z.strictObject({ action: z.literal("resolve"), id: z.uuid(), status: z.enum(["Approved", "Rejected", "Closed"]) }),
  invitation.extend({ action: z.literal("invite") }),
  invitation.extend({
    action: z.literal("addEmployee"), employeeId: title.max(80), department: title.max(120), title: title.max(120),
    phone: z.string().trim().max(50).regex(/^\+?[\d ()-]{7,49}$/).refine(value => value.replace(/\D/g, "").length >= 7),
    managerId: title, employment: title.max(120), location: title.max(120), joiningDate: z.iso.date(),
    avatar: z.string().max(6990600).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/).optional(),
  }),
  z.strictObject({ action: z.literal("bulkInvite"), rows: z.array(invitation.extend({
    title: short.optional(), joiningDate: z.iso.date().optional(), employeeId: short.max(80).optional(),
  })).min(1).max(100) }),
]);

function profilePhoto(member: import("../modules/organizations/organization.model.ts").Member) {
  const avatar = member.personal?.profile?.value?.avatar;
  return typeof avatar === "string" && /^data:image\/(png|jpeg|webp);base64,/.test(avatar) ? avatar : undefined;
}

export function mountHr(router: Router, db: Database, config: ServerConfig, sendMail: SendMail) {
  const path = "/:orgId/hr";
  router.use(path, (req, _res, next) => {
    if (req.member.role !== "HR Manager") throw denied();
    next();
  });
  const employeePath = path + "/employees/:id";
  mountDocuments(router, employeePath, db, config);
  router.get(employeePath, (req, res) => {
    const { workspace } = req;
    const member = workspace.members.find(row => String(row.id) === req.params.id);
    if (!member) throw missing();
    const today = todayInWorkspace();
    const records = (workspace.hr ?? []).filter(row => row.employee === req.params.id);
    const days = new Map<string, string>();
    const used = new Set<string>();
    for (const row of records) {
      if (row.day > today) continue;
      if (row.kind === "attendance" && row.presence) days.set(row.day, row.presence);
      if (row.kind === "leave" && row.status === "Approved") {
        days.set(row.day, "On Leave");
        if (row.day.slice(0, 4) === today.slice(0, 4)) used.add(row.day);
      }
    }
    const month = [...days].filter(([day]) => day.slice(0, 7) === today.slice(0, 7)).map(([, status]) => status);
    const history = [...(member.hrHistory ?? []), ...records.map(row => ({
      at: row.at ?? row.day, actor: row.actor, detail: row.kind + " · " + row.detail + " · " + row.status,
    }))].sort((a, b) => b.at.localeCompare(a.at));
    reply(res, {
      version: workspace.version, email: member.email, joined: member.joiningDate ?? member.joinedDate, status: member.status, records, history,
      avatar: profilePhoto(member),
      profile: { employment: "", location: "", office: "", manager: "", cycle: "", probationPeriod: "", confirmationDate: "", workMode: "", leave: null, salary: null, rating: null,
        nextPay: "", lastReview: "", nextReview: "", assets: [], ...member.hrProfile,
        documents: [...(member.hrProfile?.documents ?? []), ...(member.hrDocuments ?? [])],
        name: member.name, title: member.title ?? "", phone: member.phone ?? "", department: member.department ?? "", employeeId: member.employeeId ?? "" },
      used: used.size, attendance: ["Present", "Absent", "On Leave"].map(status => month.filter(value => value === status).length),
    });
  });
  router.patch(employeePath, async (req, res) => {
    const { workspace, member } = req;
    const target = workspace.members.find(row => String(row.id) === req.params.id);
    if (!target) throw missing();
    if (target.role !== "Employee") throw denied();
    const { version, profile: next } = parse(z.strictObject({ version: z.number().int().nonnegative(), profile }), req.body);
    if (workspace.version !== version) throw conflict("Reload the profile before saving.");
    if (next.employeeId && workspace.members.some(row => row !== target && row.employeeId?.toLowerCase() === next.employeeId.toLowerCase())) throw conflict("Employee ID already exists.");
    const { name, employeeId, department, title, phone } = next;
    if (next.manager !== target.hrProfile?.manager) delete next.managerId;
    Object.assign(target, { name, employeeId, department, title, phone, hrProfile: next });
    target.hrHistory = [...(target.hrHistory ?? []), { at: new Date().toISOString(), actor: String(member.id), detail: "Employee profile updated" }];
    const saved = await db.workspaces.updateOne({ _id: workspace._id, version, "members.id": target.id },
      { $set: { "members.$": target }, $inc: { version: 1, teamVersion: 1 } });
    if (!saved.modifiedCount) throw conflict("Reload the profile before saving.");
    reply(res, { saved: true });
  });
  router.get(path, (req, res) => {
    const { workspace } = req;
    const today = todayInWorkspace();
    const start = parse(z.iso.date(), req.query.start ?? today);
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
    const days = Array.from({ length: 7 }, (_, index) => new Date(+date + index * 86400000).toISOString().slice(0, 10));
    const members = workspace.members.map(member => {
      const { id, name, department, status, role } = member;
      const directory = req.query.photos === "1";
      const details = directory ? {
        email: member.email, avatar: profilePhoto(member), employeeId: member.employeeId, title: member.title,
        joined: member.joiningDate ?? member.joinedDate, manager: member.hrProfile?.manager, managerId: member.hrProfile?.managerId, location: member.hrProfile?.location,
        employment: member.hrProfile?.employment, documents: [...(member.hrProfile?.documents ?? []), ...(member.hrDocuments ?? [])], history: member.hrHistory,
      } : {};
      return { id: String(id), name, department, status, role, ...details };
    });
    const active = new Set(members.filter(row => row.status === "Active").map(row => row.id));
    const records = workspace.hr ?? [];
    const counts = (day: string) => {
      const states = new Map<string, string>();
      for (const row of records) {
        if (row.day !== day || !row.employee || !active.has(row.employee)) continue;
        if (row.kind === "attendance" && row.presence) states.set(row.employee, row.presence);
        if (row.kind === "leave" && row.status === "Approved") states.set(row.employee, "On Leave");
      }
      const values = [...states.values()];
      return { day, present: values.filter(v => v === "Present").length, absent: values.filter(v => v === "Absent").length,
        leave: values.filter(v => v === "On Leave").length };
    };
    const pending = (kind: string) => records.filter(row => row.kind === kind && row.status === "Pending").length;
    reply(res, { today, designations: workspace.designations ?? [], departments: workspace.departments ?? [], days, week: days.slice(0, 5).map(counts), current: counts(today), members, records,
      total: active.size, requests: pending("leave") + pending("correction"), positions: pending("position"),
      actions: ["leave", "correction", "onboarding", "probation", "payroll"].map(pending), version: workspace.version });
  });
  router.post(path, async (req, res) => {
    const { workspace, member } = req;
    const { version: expected, change } = parse(z.strictObject({ version: z.number().int().nonnegative(), change: input }), req.body);
    // Bulk invitations only append records. Validate against the latest authenticated snapshot.
    const version = workspace.version;
    if (change.action !== "bulkInvite" && version !== expected) throw conflict("Workspace changed. Refresh and try again.");
    const records = workspace.hr ??= [];
    let invites: typeof workspace.members = [];
    if (change.action === "invite" || change.action === "bulkInvite" || change.action === "addEmployee") {
      const rows = change.action === "bulkInvite" ? change.rows : [change];
      const updated = updateTeam([...workspace.members.map(row => memberLabel(workspace, row)),
        ...rows.map(({ name, email, department }) => ({ id: randomUUID(), name, email, department, role: "Employee" as const, status: "Pending" as const }))], workspace, member);
      workspace.members = updated.rows;
      workspace.teamVersion++;
      invites = updated.invites;
      if (change.action === "bulkInvite") {
        const ids = new Set(workspace.members.map(row => row.employeeId?.toLowerCase()).filter(Boolean));
        change.rows.forEach((row, index) => {
          const id = row.employeeId?.toLowerCase();
          if (id && ids.has(id)) throw conflict("Employee ID already exists.");
          if (id) ids.add(id);
          Object.assign(invites[index], { title: row.title ?? "", joiningDate: row.joiningDate, employeeId: row.employeeId ?? "" });
        });
      }
      if (change.action === "addEmployee") {
        const manager = workspace.members.find(row => String(row.id) === change.managerId && row.status === "Active");
        if (!manager) throw bad("Choose an active reporting manager.");
        if (workspace.members.some(row => row.employeeId?.toLowerCase() === change.employeeId.toLowerCase())) throw conflict("Employee ID already exists.");
        const { employeeId, title, phone, employment, location, joiningDate, avatar } = change;
        const created = invites[0];
        Object.assign(created, { employeeId, title, phone, joiningDate });
        created.hrProfile = { name: created.name, department: change.department, employeeId, title, phone, employment, location,
          office: location, manager: manager.name, managerId: String(manager.id), cycle: "", leave: null, salary: null, rating: null,
          nextPay: "", lastReview: "", nextReview: "", documents: [], assets: [] };
        if (avatar) {
          const bytes = Buffer.from(avatar.split(",")[1], "base64");
          if (bytes.length > 5 * 1024 * 1024 || !(avatar.startsWith("data:image/png") ? bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
            : avatar.startsWith("data:image/jpeg") ? bytes.subarray(0, 3).toString("hex") === "ffd8ff"
            : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP")) throw bad("Choose a valid JPG, PNG or WebP image up to 5 MB.");
          created.personal = { profile: { value: { avatar }, version: 1 } };
        }
        created.hrHistory = [{ at: new Date().toISOString(), actor: String(member.id), detail: "Employee profile created" }];
      }
      enqueueAutomationChanges(workspace, new Set(["team"]));
    } else if (change.action === "designation") {
      const list = workspace.designations ??= [];
      const previous = list.find(row => row.name === change.previous);
      if (change.previous && !previous && !workspace.members.some(row => row.title === change.previous)) throw missing();
      if (list.some(row => row !== previous && row.name.toLowerCase() === change.name.toLowerCase()) ||
        workspace.members.some(row => row.title !== change.previous && row.title?.toLowerCase() === change.name.toLowerCase())) throw conflict("Designation already exists.");
      if (change.previous && change.previous !== change.name) {
        for (const row of workspace.members) if (row.title === change.previous) row.title = change.name;
        workspace.teamVersion++;
      }
      const { name, department, level, description, active } = change;
      const next = { name, department, level, description, active };
      if (previous) Object.assign(previous, next);
      else list.push(next);
    } else if (change.action === "department") {
      const departments = workspace.departments ??= [];
      const previous = departments.find(row => row.name === change.previous);
      if (change.head && !workspace.members.some(row => String(row.id) === change.head && row.status === "Active")) throw bad("Choose an active department head.");
      if (departments.some(row => row !== previous && row.name.toLowerCase() === change.name.toLowerCase()) ||
        workspace.members.some(row => row.department !== change.previous && row.department?.toLowerCase() === change.name.toLowerCase())) throw conflict("Department already exists.");
      if (change.previous && !previous && !workspace.members.some(row => row.department === change.previous)) throw missing();
      if (change.previous && change.previous !== change.name) {
        for (const row of workspace.members) if (row.department === change.previous) row.department = change.name;
        for (const row of workspace.designations ?? []) if (row.department === change.previous) row.department = change.name;
        workspace.teamVersion++;
      }
      const { name, description, head, archived } = change;
      const next = { name, description, head, archived, created: previous?.created ?? todayInWorkspace() };
      if (previous) Object.assign(previous, next);
      else departments.push(next);
    } else if (change.action === "reporting") {
      const active = workspace.members.filter(row => row.status === "Active");
      const employee = active.find(row => String(row.id) === change.employee);
      const manager = active.find(row => String(row.id) === change.managerId);
      if (!employee || (change.managerId && !manager)) throw bad("Select active members.");
      const seen = new Set([employee]);
      let current = manager;
      while (current) {
        if (seen.has(current)) throw bad("Reporting lines cannot form a cycle.");
        seen.add(current);
        const parent = current.hrProfile;
        current = active.find(row => parent?.managerId ? String(row.id) === parent.managerId : row.name === parent?.manager);
      }
      const profile = employee.hrProfile ?? {
        name: employee.name, employeeId: employee.employeeId ?? "", title: employee.title ?? "", phone: employee.phone ?? "",
        department: employee.department ?? "", location: "", office: "", employment: "", cycle: "", leave: null, salary: null,
        rating: null, nextPay: "", lastReview: "", nextReview: "", documents: [], assets: [],
      };
      employee.hrProfile = { ...profile, manager: manager?.name ?? "", managerId: change.managerId };
      employee.hrHistory = [...(employee.hrHistory ?? []), { at: new Date().toISOString(), actor: String(member.id), detail: "Reporting manager updated" }];
    } else if (change.action === "resolve") {
      const record = records.find(row => row.id === change.id);
      if (!record) throw missing();
      if (record.status !== "Pending") throw conflict("Already reviewed.");
      if (["leave", "correction"].includes(record.kind) === (change.status === "Closed")) throw bad("Invalid decision.");
      record.status = change.status;
      record.at = new Date().toISOString();
    } else {
      const row = change.entry;
      if (!["position", "announcement"].includes(row.kind) && !workspace.members.some(m => String(m.id) === row.employee && m.status === "Active")) throw bad("Select an active employee.");
      if (row.kind === "attendance" && !row.presence) throw bad("Choose attendance status.");
      if (row.kind === "attendance") workspace.hr = records.filter(r => !(r.kind === row.kind && r.employee === row.employee && r.day === row.day));
      workspace.hr.push({ ...row, at: new Date().toISOString(), id: randomUUID(), actor: String(member.id), status: ["attendance", "announcement", "shift"].includes(row.kind) ? "Recorded" : "Pending" });
    }
    const result = await db.workspaces.replaceOne({ _id: workspace._id, version }, { ...workspace, version: version + 1 });
    if (!result.modifiedCount) throw conflict("Workspace changed. Refresh and try again.");
    const delivery = await Promise.allSettled(invites.map(invite => emailInvitation(config, sendMail, workspace, invite)));
    const failures = delivery.filter(item => item.status === "rejected").length;
    if (failures) return reply(res, { warning: "Invitations saved. Email delivery failed for " + failures + " recipient(s)." });
    reply(res, { saved: true });
  });
}
