import { randomUUID } from "node:crypto";
import { mountDocuments, hrFiles, proofInput } from "./hr-documents.ts";
import { validFile } from "../modules/expenses/expense-receipts.service.ts";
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
  late: z.boolean().optional(),
  checkIn: z.iso.time({ precision: -1 }).optional(),
  checkOut: z.iso.time({ precision: -1 }).optional(),
  lateMinutes: z.number().int().min(1).max(1439).optional(),
});
const correction = z.strictObject({
  day: z.iso.date(), issue: z.enum(["Missed Punch", "Incorrect Hours", "Marked Absent"]),
  checkIn: z.iso.time({ precision: -1 }), checkOut: z.iso.time({ precision: -1 }), detail: title,
});
export type HrRecord = z.output<typeof entry> & { id: string; status: string; actor: string; at?: string;
  issue?: string; submittedAt?: string; reviewedAt?: string; reviewer?: string; punchInAt?: string; punchOutAt?: string;
  sessions?: { start: string; end?: string }[];
  manual?: boolean; location?: string; proof?: { id: string; name: string; mime: string; size: number } };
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
const team = z.strictObject({
  code: title.max(32).toUpperCase().optional(),
  name: title.max(120), description: z.string().trim().max(250), department: short, location: short,
  lead: short, manager: short, members: z.array(title).max(500), status: z.enum(["Active", "In Setup", "Inactive"]),
});
export type HrTeam = z.output<typeof team> & { id: string };
const shift = z.strictObject({
  name: title, code: short.min(1), description: z.string().trim().max(250), type: short.min(1),
  breakMinutes: z.number().int().min(0).max(720).optional(), graceMinutes: z.number().int().min(0).max(120).optional(),
  weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(), timezone: z.enum(["Asia/Kolkata","UTC"]).optional(),
  start: z.iso.time({precision:-1}), end: z.iso.time({precision:-1}),
  status: z.enum(["Active","Draft","Inactive"]), employees: z.array(title).max(500)
});
export type Shift = z.output<typeof shift> & { id:string; created:string; createdBy?:string; createdAt?:string; updatedAt?:string; updatedBy?:string };

const input = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("correction"), employee: title, request: correction }),
  z.strictObject({ action: z.literal("markAttendance"), day: z.iso.date(), employees: z.array(title).min(1).max(500),
    manual: z.strictObject({ location: title.max(120), notes: z.string().trim().max(500), proof: proofInput.optional() }).optional(),
    presence: z.enum(["Present", "Absent", "On Leave"]), late: z.boolean(), checkIn: entry.shape.checkIn,
    checkOut: entry.shape.checkOut, lateMinutes: entry.shape.lateMinutes }),
  z.strictObject({ action: z.literal("team"), id: z.uuid().optional(), team }),
  z.strictObject({ action: z.literal("designation"), previous: short, name: title.max(120), department: short, code: title.max(32).toUpperCase().optional(),
    description: z.string().trim().max(500), level: z.enum(["L1 · Junior", "L2 · Mid", "L3 · Senior", "L4 · Lead", "L5 · Executive", ""]), active: z.boolean() }),
  z.strictObject({ action: z.literal("department"), previous: short, name: title.max(120), code: title.max(32).toUpperCase().optional(), description: z.string().trim().max(250), head: short, archived: z.boolean() }),
  z.strictObject({ action: z.literal("reporting"), employee: title, managerId: short }),
  z.strictObject({ action:z.literal("assignShift"), employee:title, days:z.array(z.iso.date()).min(1).max(7), shiftId:z.uuid().nullable() }),
  z.strictObject({ action: z.literal("shift"), id: z.uuid().optional(), shift }),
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

function requestCorrection(records: HrRecord[], employee: string, actor: string, request: z.output<typeof correction>) {
  if (request.day > todayInWorkspace() || request.checkOut <= request.checkIn) throw bad("Use a valid date and a check-out after check-in.");
  if (records.some(row => row.kind === "correction" && row.employee === employee && row.day === request.day && row.status === "Pending"))
    throw conflict("A correction is already pending for this date.");
  const submittedAt = new Date().toISOString();
  records.push({ ...request, id: randomUUID(), kind: "correction", actor, employee, submittedAt, at: submittedAt, status: "Pending" });
}

export function mountHr(router: Router, db: Database, config: ServerConfig, sendMail: SendMail) {
  const self = "/:orgId/attendance";
  router.use(self, (req, _res, next) => {
    if (req.member.role === "Owner" || req.member.status !== "Active") throw denied();
    next();
  });
  function sessionsFor(row?: HrRecord) {
    if (!row) return [];
    if (row.sessions) return row.sessions;
    if (row.punchInAt) return [{ start: row.punchInAt, end: row.punchOutAt }];
    if (!row.checkIn || !row.checkOut) return [];
    const timestamp = (time: string) => new Date(row.day + "T" + time + ":00+05:30").toISOString();
    return [{ start: timestamp(row.checkIn), end: timestamp(row.checkOut) }];
  }
  function openRecord(rows: HrRecord[], employee: string) {
    return rows.find(r => r.kind === "attendance" && r.employee === employee && r.checkIn && !r.checkOut);
  }
  function attendanceState(rows: HrRecord[], employee: string, now: Date, multiple: boolean) {
    const today = todayInWorkspace(now);
    const own = rows.filter(row => row.employee === employee);
    const record = openRecord(own, employee) ?? own.find(row => row.kind === "attendance" && row.day === today);
    const sessions = sessionsFor(record);
    const active = sessions.find(session => !session.end);
    const elapsedMs = sessions.reduce((sum, session) => sum + Math.max(0,
      (session.end ? Date.parse(session.end) : now.getTime()) - Date.parse(session.start)), 0);
    return { today, attendanceDay: record?.day ?? today, serverTime: now.toISOString(), elapsedMs, activeSince: active?.start,
      canStart: multiple || !sessions.length, checkIn: record?.checkIn, checkOut: record?.checkOut,
      requests: own.filter(r => r.kind === "correction").slice(-10).reverse().map(({day,status,issue}) => ({day,status,issue})) };
  }
  router.get(self, (req, res) => {
    reply(res, attendanceState(req.workspace.hr ?? [], String(req.member.id), new Date(), req.workspace.attendancePolicy?.multipleSessions !== false));
  });
  router.post(self, async (req, res) => {
    const { workspace, member } = req;
    const employee = String(member.id);
    const records = workspace.hr ??= [];
    const change = parse(z.discriminatedUnion("action", [
      z.strictObject({ action: z.enum(["in","out"]), expectedStart: z.iso.datetime().optional() }),
      z.strictObject({ action: z.literal("correction"), request: correction }),
    ]), req.body);
    if (change.action === "correction") requestCorrection(records, employee, employee, change.request);
    else {
      const now = new Date();
      const day = todayInWorkspace(now);
      const time = now.toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
      const existing = openRecord(records, employee) ?? records.find(r => r.kind === "attendance" && r.employee === employee && r.day === day);
      const sessions = sessionsFor(existing);
      const active = sessions.find(session => !session.end);
      if (change.action === "in") {
        if (active || (existing?.checkIn && !existing.checkOut)) throw conflict("You already have an open attendance session.");
        if (sessions.length && workspace.attendancePolicy?.multipleSessions === false) throw conflict("Only one session is allowed per day.");
        if (records.some(r => r.employee === employee && r.day === day && r.kind === "leave" && r.status === "Approved")) throw conflict("You have approved leave today.");
        if (existing?.presence === "On Leave") throw conflict("You are on leave today.");
        if (existing) records.splice(records.indexOf(existing),1);
        sessions.push({ start: now.toISOString() });
        records.push({ ...existing, id: existing?.id ?? randomUUID(), kind: "attendance", employee, actor: employee, day, detail: "Punch in", presence: "Present",
          status: "Recorded", checkIn: existing?.checkIn ?? time, checkOut: undefined, sessions,
          punchInAt: now.toISOString(), punchOutAt: undefined, at: now.toISOString(), location: existing?.location ?? member.hrProfile?.location });
      } else {
        if (!existing?.checkIn || existing.checkOut) throw conflict("No open punch found.");
        if (change.expectedStart && change.expectedStart !== active?.start) throw conflict("Attendance changed. Refresh and try again.");
        if (active) active.end = now.toISOString();
        else {
          if (day === existing.day && time <= existing.checkIn) throw bad("Punch out after the check-in minute.");
          sessions.push({ start: new Date(existing.day + "T" + existing.checkIn + ":00+05:30").toISOString(), end: now.toISOString() });
        }
        existing.sessions = sessions;
        existing.checkOut = time;
        existing.punchOutAt = now.toISOString();
        existing.at = now.toISOString();
        existing.detail = "Punch out";
      }
    }
    const result = await db.workspaces.updateOne({ _id: workspace._id, version: workspace.version }, { $set: { hr: records }, $inc: { version: 1 } });
    if (!result.modifiedCount) throw conflict("Attendance changed. Refresh and try again.");
    reply(res, { saved: true, ...attendanceState(records, employee, new Date(), workspace.attendancePolicy?.multipleSessions !== false) });
  });
  const path = "/:orgId/hr";
  router.use(path, (req, _res, next) => {
    if (req.member.role !== "HR Manager") throw denied();
    next();
  });
  const employeePath = path + "/employees/:id";
  mountDocuments(router, employeePath, db, config);
  const storage = hrFiles(db, config);
  router.get(path + "/attendance/:id/proof", async (req, res) => {
    const row = req.workspace.hr?.find(r => r.id === req.params.id);
    if (!row?.proof || !row.employee) throw missing();
    const bytes = await storage.load({ _id: row.proof.id, org: req.workspace._id, employee: row.employee });
    res.set("Cache-Control", "private, no-store").attachment(row.proof.name).type(row.proof.mime).send(bytes);
  });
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
    const statesFor = (day: string) => {
      const states = new Map<string, string>();
      for (const row of records) {
        if (row.day !== day || !row.employee || !active.has(row.employee)) continue;
        if (row.kind === "attendance" && row.presence) states.set(row.employee, row.late ? "Late" : row.presence);
        if (row.kind === "leave" && row.status === "Approved") states.set(row.employee, "On Leave");
      }
      return states;
    };
    const counts = (day: string, values: (string | undefined)[]) => {
      return { day, present: values.filter(v => v === "Present" || v === "Late").length, late: values.filter(v => v === "Late").length,
        absent: values.filter(v => v === "Absent").length,
        leave: values.filter(v => v === "On Leave").length };
    };
    const todayStates = statesFor(today);
    const departments = new Map<string, string[]>();
    for (const member of members) {
      if (!active.has(member.id)) continue;
      const name = member.department || "Unassigned";
      const group = departments.get(name) ?? [];
      group.push(member.id);
      departments.set(name, group);
    }
    const attendance = [...departments].map(([name, ids]) => ({ name, total: ids.length, ...counts(today, ids.map(id => todayStates.get(id))) }));
    const pending = (kind: string) => records.filter(row => row.kind === kind && row.status === "Pending").length;
    reply(res, { today, attendance, assignments: workspace.shiftAssignments ?? [], shifts: workspace.shifts ?? [], teams: workspace.hrTeams ?? [], designations: workspace.designations ?? [], departments: workspace.departments ?? [], days,
      week: days.slice(0, 5).map(day => counts(day, [...statesFor(day).values()])), current: counts(today, [...todayStates.values()]), members, records,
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
    let uploaded: { _id: string; org: string; employee: string } | undefined;
    const removed: { _id: string; org: string; employee: string }[] = [];
    let invites: typeof workspace.members = [];
    if (change.action === "assignShift") {
      if (!workspace.members.some(m=>String(m.id)===change.employee && m.status==="Active")) throw bad("Choose an active employee.");
      const shift = workspace.shifts?.find(s=>s.id===change.shiftId && s.status==="Active");
      if (change.shiftId && !shift) throw bad("Choose an active shift.");
      const assignments = workspace.shiftAssignments ??= [];
      const at = new Date().toISOString();
      for (const day of new Set(change.days)) {
        assignments.push({day,employee:change.employee,shiftId:change.shiftId,at,actor:member.name});
      }
    } else if (change.action === "shift") {
      const shifts = workspace.shifts ??= [];
      const old = shifts.find(item => item.id === change.id);
      if (change.id && !old) throw missing();
      const next = change.shift;
      if (next.start === next.end) throw bad("Choose different start and end times.");
      const minute = (t:string) => Number(t.slice(0,2))*60+Number(t.slice(3));
      if ((next.breakMinutes ?? 0) >= (minute(next.end)-minute(next.start)+1440)%1440) throw bad("Break must be shorter than the shift.");
      if (shifts.some(item => item !== old && item.code.toLowerCase() === next.code.toLowerCase())) throw conflict("Shift code already exists.");
      const active = new Set(workspace.members.filter(m => m.status === "Active").map(m => String(m.id)));
      if (next.employees.some(id => !active.has(id))) throw bad("Select active employees.");
      const timestamp = new Date().toISOString();
      const actor = member.name + " (" + member.role + ")";
      const saved = { ...next, createdAt: old ? old.createdAt : timestamp, createdBy: old ? old.createdBy : actor,
        updatedAt: timestamp, updatedBy: actor, employees: [...new Set(next.employees)], id: old?.id ?? randomUUID(), created: old?.created ?? todayInWorkspace() };
      if (old) shifts.splice(shifts.indexOf(old),1,saved);
      else shifts.push(saved);
    } else if (change.action === "invite" || change.action === "bulkInvite" || change.action === "addEmployee") {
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
    } else if (change.action === "team") {
      const teams = workspace.hrTeams ??= [];
      const existing = teams.find(t => t.id === change.id);
      if (change.id && !existing) throw missing();
      const next = change.team;
      if (next.code && teams.some(t => t !== existing && t.code === next.code)) throw conflict("Team code already exists.");
      if (teams.some(t => t !== existing && t.name.toLowerCase() === next.name.toLowerCase())) throw conflict("Team already exists.");
      const active = new Set(workspace.members.filter(m => m.status === "Active").map(m => String(m.id)));
      if ([next.lead, next.manager, ...next.members].some(id => id && !active.has(id))) throw bad("Choose active workspace members.");
      if (next.lead && next.lead === next.manager) throw bad("Choose a different reporting manager.");
      if (next.status === "Active" && (!next.lead || !next.manager || !next.department)) throw bad("An active team needs a lead, reporting manager and department.");
      next.members = [...new Set(next.members)];
      if (existing) Object.assign(existing, next);
      else teams.push({ ...next, id: randomUUID() });
    } else if (change.action === "markAttendance") {
      const ids = new Set(change.employees);
      const active = new Set(workspace.members.filter(m => m.status === "Active").map(m => String(m.id)));
      if ([...ids].some(id => !active.has(id))) throw bad("Select active employees.");
      const { day, presence, late, checkIn, checkOut, lateMinutes } = change;
      const manual = change.manual;
      if (manual && (ids.size !== 1 || day > todayInWorkspace() || (presence === "Present" && (!checkIn || !checkOut)))) throw bad("Check employee, date and working hours.");
      if (presence !== "Present" && (checkIn || checkOut || late)) throw bad("Only present employees can have working hours.");
      if (checkOut && (!checkIn || checkOut <= checkIn)) throw bad("Check-out must be after check-in.");
      if (lateMinutes && !late) throw bad("Select Late to enter late minutes.");
      const previous = records.filter(row => row.kind === "attendance" && row.day === day && ids.has(row.employee ?? ""));
      workspace.hr = records.filter(row => !previous.includes(row));
      for (const employee of ids) {
        const old = previous.find(row => row.employee === employee);
        let proof = old?.proof;
        if (manual?.proof) {
          const { name, mime, data } = manual.proof;
          const bytes = Buffer.from(data, "base64");
          if (bytes.length > 5 * 1024 ** 2 || !validFile(bytes, mime)) throw bad("Choose a valid PDF, JPG or PNG up to 5 MB.");
          uploaded = { _id: randomUUID(), org: workspace._id, employee };
          await storage.store(uploaded, bytes);
          if (proof) removed.push({ _id: proof.id, org: workspace._id, employee });
          proof = { id: uploaded._id, name, mime, size: bytes.length };
        }
        workspace.hr.push({ id: randomUUID(), kind: "attendance", employee, day, presence, late, checkIn, checkOut, lateMinutes,
          manual: !!manual || old?.manual, location: manual?.location ?? old?.location, proof,
          detail: manual?.notes || old?.detail || "Attendance", status: "Recorded", actor: String(member.id), at: new Date().toISOString() });
      }
    } else if (change.action === "designation") {
      const list = workspace.designations ??= [];
      if (!change.previous && (!change.code || !change.department || !change.level)) throw bad("Enter a code, department and job level.");
      if (change.code && list.some(row => row.name !== change.previous && row.code === change.code)) throw conflict("Designation code already exists.");
      const previous = list.find(row => row.name === change.previous);
      if (change.previous && !previous && !workspace.members.some(row => row.title === change.previous)) throw missing();
      if (list.some(row => row !== previous && row.name.toLowerCase() === change.name.toLowerCase()) ||
        workspace.members.some(row => row.title !== change.previous && row.title?.toLowerCase() === change.name.toLowerCase())) throw conflict("Designation already exists.");
      if (change.previous && change.previous !== change.name) {
        for (const row of workspace.members) if (row.title === change.previous) row.title = change.name;
        workspace.teamVersion++;
      }
      const { name, department, level, description, active } = change;
      const next = { name, department, level, description, active, code: change.code ?? previous?.code };
      if (previous) Object.assign(previous, next);
      else list.push(next);
    } else if (change.action === "department") {
      const departments = workspace.departments ??= [];
      const previous = departments.find(row => row.name === change.previous);
      if (change.code && departments.some(row => row !== previous && row.code === change.code)) throw conflict("Department code already exists.");
      if (change.head && !workspace.members.some(row => String(row.id) === change.head && row.status === "Active")) throw bad("Choose an active department head.");
      if (departments.some(row => row !== previous && row.name.toLowerCase() === change.name.toLowerCase()) ||
        workspace.members.some(row => row.department !== change.previous && row.department?.toLowerCase() === change.name.toLowerCase())) throw conflict("Department already exists.");
      if (change.previous && !previous && !workspace.members.some(row => row.department === change.previous)) throw missing();
      if (change.previous && change.previous !== change.name) {
        for (const row of workspace.members) if (row.department === change.previous) row.department = change.name;
        for (const row of workspace.designations ?? []) if (row.department === change.previous) row.department = change.name;
        for (const row of workspace.hrTeams ?? []) if (row.department === change.previous) row.department = change.name;
        workspace.teamVersion++;
      }
      const { name, description, head, archived } = change;
      const next = { name, description, head, archived, code: change.code ?? previous?.code, created: previous?.created ?? todayInWorkspace() };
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
    } else if (change.action === "correction") {
      if (!workspace.members.some(m => String(m.id) === change.employee && m.status === "Active")) throw bad("Select an active employee.");
      requestCorrection(records, change.employee, String(member.id), change.request);
    } else if (change.action === "resolve") {
      const record = records.find(row => row.id === change.id);
      if (!record) throw missing();
      if (record.status !== "Pending") throw conflict("Already reviewed.");
      if (["leave", "correction"].includes(record.kind) === (change.status === "Closed")) throw bad("Invalid decision.");
      if (record.kind === "correction") {
        record.submittedAt ??= record.at;
        record.reviewedAt = new Date().toISOString();
        record.reviewer = String(member.id);
        if (change.status === "Approved" && record.checkIn && record.checkOut) {
          const old = records.find(r => r.kind === "attendance" && r.employee === record.employee && r.day === record.day);
          if (records.some(r => r.kind === "leave" && r.status === "Approved" && r.employee === record.employee && r.day === record.day)) throw conflict("Approved leave exists for this date.");
          if (old && old.at && record.submittedAt && old.at > record.submittedAt) throw conflict("Attendance changed after submission. Review the current record first.");
          if (old) records.splice(records.indexOf(old), 1);
          records.push({ ...old, id: randomUUID(), employee: record.employee, day: record.day, actor: String(member.id), at: record.reviewedAt,
            kind: "attendance", status: "Recorded", detail: record.detail, presence: "Present", late: false, lateMinutes: undefined,
            checkIn: record.checkIn, checkOut: record.checkOut, sessions: undefined, punchInAt: undefined, punchOutAt: undefined });
        }
      }
      record.status = change.status;
      record.at = new Date().toISOString();
    } else {
      const row = change.entry;
      if (!["position", "announcement"].includes(row.kind) && !workspace.members.some(m => String(m.id) === row.employee && m.status === "Active")) throw bad("Select an active employee.");
      if (row.kind === "attendance" && !row.presence) throw bad("Choose attendance status.");
      if (row.late && (row.kind !== "attendance" || row.presence !== "Present")) throw bad("Late arrivals must be present.");
      if (row.kind === "attendance") workspace.hr = records.filter(r => !(r.kind === row.kind && r.employee === row.employee && r.day === row.day));
      workspace.hr.push({ ...row, at: new Date().toISOString(), id: randomUUID(), actor: String(member.id), status: ["attendance", "announcement", "shift"].includes(row.kind) ? "Recorded" : "Pending" });
    }
    const result = await db.workspaces.replaceOne({ _id: workspace._id, version }, { ...workspace, version: version + 1 });
    if (!result.modifiedCount) {
      if (uploaded) await storage.files.deleteOne(uploaded);
      throw conflict("Workspace changed. Refresh and try again.");
    }
    for (const ref of removed) await storage.files.deleteOne(ref);
    const delivery = await Promise.allSettled(invites.map(invite => emailInvitation(config, sendMail, workspace, invite)));
    const failures = delivery.filter(item => item.status === "rejected").length;
    if (failures) return reply(res, { warning: "Invitations saved. Email delivery failed for " + failures + " recipient(s)." });
    reply(res, { saved: true });
  });
}
