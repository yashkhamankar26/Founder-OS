import { randomUUID } from "node:crypto";
import { mountDocuments, hrFiles, proofInput } from "./hr-documents.js";
import { validFile } from "../modules/expenses/expense-receipts.service.js";
import type { Router } from "express";
import { z } from "zod";
import type { Database } from "../config/database.js";
import type { ServerConfig } from "../config/env.js";
import type { SendMail } from "../infrastructure/email/mailer.js";
import { bad, conflict, denied, missing } from "../common/errors/app-error.js";
import { parse } from "../common/middleware/validate-request.js";
import { reply } from "../common/utils/reply.js";
import { todayInWorkspace } from "../common/utils/workspace-date.js";
import { title } from "../common/utils/record-validation.js";
import { emailInvitation, memberLabel, updateTeam } from "../modules/memberships/memberships.service.js";
import { enqueueAutomationChanges } from "../modules/workflows/automation.service.js";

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
  requestId?: string; leaveType?: string;
  job?:z.output<typeof opening>;
  templateId?:string; startedAt?:string;
  buddy?:string;target?:string;notes?:{text:string;at:string;actor:string}[];
  requested?:string;exitType?:string;
  exit?:boolean; tasks?:{name:string;done:boolean;owner?:string;due?:string;completedAt?:string}[];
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

const allowance = z.number().int().min(0).max(366);
const allocation = z.strictObject({employee:title,year:z.string().regex(/^\d{4}$/),days:z.tuple([allowance,allowance,allowance,allowance])});
export type LeaveAllocation = z.output<typeof allocation>;
const leaveType = z.strictObject({name:short.min(1),description:short,paid:z.boolean(),days:allowance.nullable(),carry:allowance.nullable(),expiry:z.number().int().min(0).max(120),active:z.boolean()});
export type LeaveType = z.output<typeof leaveType>;
const defaults:LeaveType[] = [
  {name:"Annual Leave",description:"Planned time off for rest and personal activities.",paid:true,days:24,carry:12,expiry:12,active:true},
  {name:"Sick Leave",description:"Time off for illness or medical recovery.",paid:true,days:12,carry:0,expiry:0,active:true},
  {name:"Casual Leave",description:"Short, unplanned personal leave.",paid:true,days:6,carry:2,expiry:0,active:true},
  {name:"Maternity Leave",description:"Leave for childbirth and postnatal care.",paid:true,days:182,carry:null,expiry:0,active:true},
  {name:"Unpaid Leave",description:"Extended leave without pay.",paid:false,days:null,carry:null,expiry:0,active:true}
];
const policy = z.strictObject({name:short.min(1),description:short,location:short,cl:allowance,sl:allowance,el:allowance,carry:allowance,accrual:short,workflow:short.min(1),effective:z.iso.date(),active:z.boolean()});
export type LeavePolicy = z.output<typeof policy> & {id:string};
const policies:LeavePolicy[] = [
  {id:"standard",name:"Standard Employee Policy",description:"Default policy for all full-time employees.",cl:12,sl:12,el:5,carry:10,accrual:"1 day per month"},
  {id:"probation",name:"Probation Policy",description:"For employees in probation (typically first 3–6 months).",cl:4,sl:6,el:0,carry:0,accrual:"Pro-rated"},
  {id:"remote",name:"Remote Employee Policy",description:"Leave rules for fully remote employees.",cl:15,sl:12,el:5,carry:15,accrual:"1.25 days per month"},
  {id:"manager",name:"Manager Policy",description:"Leave policy for team leads and managers.",cl:20,sl:12,el:5,carry:20,accrual:"~1.67 days per month"}
].map(p=>({...p,location:"",active:true,effective:"2025-01-01",workflow:(p.id==="manager"?"Department Head":"Reporting Manager")+" → HR"}));
export type PayrollRun={period:string;stage:number;payslips?:{index:number;at:string;actor:string}[];history?:{stage:number;at:string;actor:string}[];reviewed?:number[];lines:{employeeId?:string;designation?:string;employee?:string;name:string;gross:number;deduction:number}[]};
const structure=z.strictObject({name:short.min(1),description:short,components:z.array(short.min(1)).min(1).max(50),active:z.boolean(),employees:z.array(title).max(500)});
export type SalaryStructure=z.output<typeof structure>&{id:string};
const component=z.strictObject({name:short.min(1),amount:z.number().min(0).max(1e9)});
const assignment=z.strictObject({employee:title,structure:short.min(1),employment:short.min(1),effective:z.iso.date(),earnings:z.array(component).min(1).max(50),deductions:z.array(component).max(50)});
export type SalaryAssignment=z.output<typeof assignment>;
const rate=z.number().min(0).max(100);
const amount=z.number().min(0).max(1e9);
const statutory=z.strictObject({
  year:z.number().int().min(2000).max(2100),
  enabled:z.tuple([z.boolean(),z.boolean(),z.boolean(),z.boolean(),z.boolean()]),
  regime:z.enum(["Old Regime","New Regime"]),slab:short.min(1),exemption:amount,
  pfEmployee:rate,pfEmployer:rate,ceiling:amount,esiEmployee:rate,esiEmployer:rate,threshold:amount,
  ptState:short.min(1),monthly:amount,annual:amount,lwfState:short.min(1),lwfEmployee:amount,lwfEmployer:amount,frequency:short.min(1)
});
export type Statutory=z.output<typeof statutory>;
const opening=z.strictObject({department:short,location:short,employment:short,manager:short,applicants:z.number().int().min(0).max(1000000),state:z.enum(["Open","In Review","In Interview","On Hold","Closed"])});
const candidate=z.strictObject({name:short.min(1),email:z.email().max(200),phone:short,role:short.min(1),experience:z.number().min(0).max(80),rating:z.number().min(0).max(5),source:short.min(1),stage:z.enum(["In Screening","In Interview","Offer Stage","Hired","Rejected"])});
export type Candidate=z.output<typeof candidate>&{id:string;at:string;created?:string;events?:{type:string;detail:string;at:string;actor:string;feedback?:string;interviewer?:string;mode?:string;feedbackAt?:string}[]};
const offer=z.strictObject({candidate:z.uuid(),role:short.min(1),department:short.min(1),salary:z.number().positive().max(1e12),joining:z.iso.date(),status:z.enum(["Draft","Pending Approval","Sent","Accepted","Declined"])});
export type Offer=z.output<typeof offer>&{id:string;name:string;email:string;created:string;sent?:string};
const onboardingTemplate=z.strictObject({name:short.min(1),description:short,category:z.enum(["Role Based","Department Based","Internship"]),department:short,status:z.enum(["Active","Draft","Archived"]),tasks:z.array(short.min(1)).min(1).max(30)});
export type OnboardingTemplate=z.output<typeof onboardingTemplate>&{id:string;at:string;actor:string};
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
  z.strictObject({action:z.literal("structure"),id:short.optional(),value:structure}),
  z.strictObject({action:z.literal("interview"),id:z.uuid(),index:z.number().int().nonnegative().optional(),detail:title,interviewer:short,mode:z.enum(["Virtual","In-person"]),feedback:short.optional()}),
  z.strictObject({action:z.literal("lifecycleSettings"),lists:z.tuple([z.array(short.min(1)).min(1).max(30),z.array(short.min(1)).min(1).max(30)])}),
  z.strictObject({action:z.literal("onboardingTemplate"),id:z.uuid().optional(),value:onboardingTemplate}),
  z.strictObject({action:z.literal("onboardingDetails"),id:z.uuid(),day:z.iso.date(),target:z.iso.date(),buddy:short,detail:title}),
  z.strictObject({action:z.literal("onboardingTask"),id:z.uuid(),index:z.number().int().nonnegative(),owner:short,due:z.iso.date()}),
  z.strictObject({action:z.literal("onboardingNote"),id:z.uuid(),text:title}),
  z.strictObject({action:z.literal("onboard"),id:z.uuid()}),
  z.strictObject({action:z.literal("finishExit"),id:z.uuid()}),
  z.strictObject({action:z.literal("exitTask"),id:z.uuid(),index:z.number().int().nonnegative(),owner:short,due:z.iso.date()}),
  z.strictObject({action:z.literal("exitNote"),id:z.uuid(),text:title}),
  z.strictObject({action:z.literal("exitRequest"),id:z.uuid().optional(),employee:title,requested:z.iso.date(),day:z.iso.date(),exitType:z.enum(["Resignation","Retirement","End of Contract","Other"]),detail:title,status:z.enum(["Pending","Approved","Rejected"])}),
  z.strictObject({action:z.literal("lifecycle"),templateId:z.uuid().optional(),employee:title,exit:z.boolean(),day:z.iso.date(),detail:title,tasks:z.array(short.min(1)).min(1).max(30)}),
  z.strictObject({action:z.literal("task"),id:z.uuid(),index:z.number().int().nonnegative(),done:z.boolean()}),
  z.strictObject({action:z.literal("offer"),id:z.uuid().optional(),value:offer}),
  z.strictObject({action:z.literal("candidateEvent"),id:z.uuid(),type:z.enum(["Note","Interview","Stage"]),detail:title}),
  z.strictObject({action:z.literal("candidates"),id:z.uuid().optional(),rows:z.array(candidate).min(1).max(500)}),
  z.strictObject({action:z.literal("opening"),id:z.uuid().optional(),detail:title,job:opening}),
  z.strictObject({action:z.literal("statutory"),value:statutory}),
  z.strictObject({action:z.literal("generatePayslips"),period:short,indices:z.array(z.number().int().nonnegative()).min(1)}),
  z.strictObject({action:z.literal("reviewPayroll"),period:short,indices:z.array(z.number().int().nonnegative()),decision:z.enum(["review","return","approve"])}),
  z.strictObject({action:z.literal("payrollRun"),period:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),stage:z.number().int().min(0).max(4),employees:z.array(title).min(1).optional()}),
  z.strictObject({action:z.literal("assignSalary"),rows:z.array(assignment).min(1).max(500)}),
  z.strictObject({action:z.literal("salary"),employee:title,annual:z.number().min(0).max(1e12),deduction:z.number().min(0).max(1e12)}),
  z.strictObject({action:z.literal("leavePolicy"),id:short.optional(),value:policy}),
  z.strictObject({action:z.literal("leaveType"),previous:short.optional(),value:leaveType.nullable()}),
  z.strictObject({action:z.literal("allocateLeave"),allocation}),
  z.strictObject({ action:z.literal("leaveRequest"), employee:title, start:z.iso.date(), end:z.iso.date(), leaveType:short.min(1), detail:title }),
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

function profilePhoto(member: import("../modules/organizations/organization.model.js").Member) {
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
  function attendanceState(rows: HrRecord[], employee: string, now: Date) {
    const today = todayInWorkspace(now);
    const own = rows.filter(row => row.employee === employee);
    const record = openRecord(own, employee) ?? own.find(row => row.kind === "attendance" && row.day === today);
    const sessions = sessionsFor(record);
    const active = sessions.find(session => !session.end);
    const elapsedMs = sessions.reduce((sum, session) => sum + Math.max(0,
      (session.end ? Date.parse(session.end) : now.getTime()) - Date.parse(session.start)), 0);
    return { today, attendanceDay: record?.day ?? today, serverTime: now.toISOString(), elapsedMs, activeSince: active?.start,
      canStart: !sessions.length && !record?.checkIn && !record?.checkOut, checkIn: record?.checkIn, checkOut: record?.checkOut,
      requests: own.filter(r => r.kind === "correction").slice(-10).reverse().map(({day,status,issue}) => ({day,status,issue})) };
  }
  router.get(self, (req, res) => {
    reply(res, attendanceState(req.workspace.hr ?? [], String(req.member.id), new Date()));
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
        if (sessions.length || existing?.checkOut) throw conflict("Only one session is allowed per day.");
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
    reply(res, { saved: true, ...attendanceState(records, employee, new Date()) });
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
        phone:member.phone, salary: member.hrProfile?.salary, deduction: workspace.payrollDeductions?.[String(id)]??0, leave: member.hrProfile?.leave, employment: member.hrProfile?.employment, documents: [...(member.hrProfile?.documents ?? []), ...(member.hrDocuments ?? [])], history: member.hrHistory,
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
    reply(res, { today, attendance, lifecycleSettings:workspace.lifecycleSettings, templates:workspace.onboardingTemplates??[], offers:workspace.offers??[], candidates:workspace.candidates??[], statutory:workspace.statutory??[], salaryAssignments:workspace.salaryAssignments??[], structures:workspace.salaryStructures??[], payroll:workspace.payrollRuns??[], policies:workspace.leavePolicies??policies, leaveTypes:workspace.leaveTypes??defaults, allocations: workspace.leaveAllocations ?? [], assignments: workspace.shiftAssignments ?? [], shifts: workspace.shifts ?? [], teams: workspace.hrTeams ?? [], designations: workspace.designations ?? [], departments: workspace.departments ?? [], days,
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
    } else if (change.action === "allocateLeave") {
      const next=change.allocation;
      if(!workspace.members.some(m=>String(m.id)===next.employee && m.status==="Active")) throw bad("Select an active employee.");
      workspace.leaveAllocations=(workspace.leaveAllocations??[]).filter(a=>a.employee!==next.employee||a.year!==next.year);
      workspace.leaveAllocations.push(next);
    } else if(change.action==="structure"){
      const items=workspace.salaryStructures??=[];
      const value=change.value;
      const old=items.find(t=>t.id===change.id);
      if(change.id&&!old&&!/^template-[0-5]$/.test(change.id)) throw missing();
      if(items.some(t=>t!==old&&t.name.toLowerCase()===value.name.toLowerCase())) throw conflict("Structure name already exists.");
      if(value.employees.some(id=>!workspace.members.some(m=>String(m.id)===id&&m.status==="Active"))) throw bad("Choose active employees.");
      for(const t of items) t.employees=t.employees.filter(id=>!value.employees.includes(id));
      const saved={...value,id:change.id??randomUUID(),employees:[...new Set(value.employees)]};
      if(old) items.splice(items.indexOf(old),1,saved);
      else items.push(saved);
    } else if(change.action==="assignSalary"){
      const list=workspace.salaryAssignments??=[];
      for(const row of change.rows){
        const target=workspace.members.find(m=>String(m.id)===row.employee&&m.status==="Active");
        if(!target?.hrProfile) throw bad("Complete the employee profile first.");
        const structure=workspace.salaryStructures?.find(t=>t.id===row.structure);
        if(!structure?.active && !( !structure && /^template-[0-4]$/.test(row.structure))) throw bad("Select an active salary structure.");
        if(row.effective>todayInWorkspace()) throw bad("Choose an effective date on or before today.");
        const total=(items:typeof row.earnings)=>Math.round(items.reduce((sum,c)=>sum+c.amount,0)*100)/100;
        const gross=total(row.earnings),deduction=total(row.deductions);
        if(!gross||deduction>gross) throw bad("Check earnings and deductions.");
        target.hrProfile.salary=gross*12;
        target.hrProfile.employment=row.employment;
        (workspace.payrollDeductions??={})[row.employee]=deduction;
        for(const t of workspace.salaryStructures??[]) t.employees=t.employees.filter(id=>id!==row.employee);
        if(structure) structure.employees.push(row.employee);
        const index=list.findIndex(a=>a.employee===row.employee);
        if(index<0) list.push(row);
        else list[index]=row;
      }
    } else if(change.action==="salary"){
      workspace.salaryAssignments=workspace.salaryAssignments?.filter(a=>a.employee!==change.employee);
      const target=workspace.members.find(m=>String(m.id)===change.employee && m.status==="Active");
      if(!target?.hrProfile) throw bad("Complete the employee profile first.");
      if(change.deduction>change.annual/12) throw bad("Deductions exceed monthly salary.");
      target.hrProfile.salary=change.annual;
      (workspace.payrollDeductions??={})[change.employee]=change.deduction;
    } else if(change.action==="interview"){
      const person=workspace.candidates?.find(c=>c.id===change.id);
      if(!person) throw missing();
      const events=person.events??=[];
      const old=change.index===undefined?undefined:events[change.index];
      if(change.index!==undefined&&old?.type!=="Interview") throw missing();
      const at=new Date().toISOString();
      person.at=at;
      if(old&&change.feedback){old.feedback=change.feedback;old.feedbackAt=at;}
      else {
        const event={type:"Interview",detail:change.detail,interviewer:change.interviewer,mode:change.mode,at,actor:member.name};
        if(old) events[change.index!]=event;
        else events.push(event);
      }
    } else if(change.action==="lifecycleSettings"){
      workspace.lifecycleSettings=change.lists;
    } else if(change.action==="onboardingTemplate"){
      const items=workspace.onboardingTemplates??=[];
      const old=items.find(t=>t.id===change.id);
      if(change.id&&!old) throw missing();
      if(items.some(t=>t!==old&&t.name.toLowerCase()===change.value.name.toLowerCase())) throw conflict("Template name already exists.");
      const saved={...change.value,id:old?.id??randomUUID(),at:new Date().toISOString(),actor:member.name};
      if(old) items.splice(items.indexOf(old),1,saved);
      else items.push(saved);
    } else if(change.action==="onboardingDetails"||change.action==="onboardingTask"||change.action==="onboardingNote"||change.action==="onboard"){
      const row=records.find(r=>r.id===change.id&&r.kind==="onboarding"&&!r.exit);
      if(!row) throw missing();
      const at=new Date().toISOString();
      if(change.action==="onboardingDetails"){
        if(change.target<change.day) throw bad("Target must follow the start date.");
        row.day=change.day;row.target=change.target;row.buddy=change.buddy;row.detail=change.detail;
      } else if(change.action==="onboardingTask"){
        const task=row.tasks?.[change.index];
        if(!task) throw missing();
        task.owner=change.owner;task.due=change.due;
      } else if(change.action==="onboardingNote"){
        (row.notes??=[]).push({text:change.text,at,actor:member.name});
      } else {
        if(!row.tasks?.length||row.tasks.some(t=>!t.done)) throw bad("Complete every task first.");
        row.status="Closed";
      }
      row.at=at;
    } else if(change.action==="finishExit"||change.action==="exitTask"||change.action==="exitNote"){
      const row=records.find(r=>r.id===change.id&&r.kind==="onboarding"&&r.exit);
      if(!row||row.status==="Rejected"||row.status==="Pending"&&row.exitType) throw bad("Select an approved exit request.");
      const at=new Date().toISOString();
      if(change.action==="finishExit"){
        if(!row.tasks?.length||row.tasks.some(t=>!t.done)) throw bad("Complete all exit tasks first.");
        row.status="Closed";
      } else if(change.action==="exitTask"){
        const task=row.tasks?.[change.index];
        if(!task||row.status==="Closed") throw bad("Select an open task.");
        task.owner=change.owner;task.due=change.due;
      } else (row.notes??=[]).push({text:change.text,actor:member.name,at});
      row.at=at;
    } else if(change.action==="exitRequest"){
      const old=records.find(r=>r.id===change.id&&r.kind==="onboarding"&&r.exit);
      if(change.id&&!old) throw missing();
      if(!workspace.members.some(m=>String(m.id)===change.employee&&m.status==="Active")) throw bad("Choose an active employee.");
      if(change.requested>todayInWorkspace()||change.day<change.requested) throw bad("Check the request and last working dates.");
      if(old&&old.employee!==change.employee) throw bad("Employee cannot be changed after creation.");
      if(old?.status==="Closed") throw conflict("This checklist is complete.");
      if(change.status!=="Rejected"&&records.some(r=>r!==old&&r.exit&&r.employee===change.employee&&["Pending","Approved"].includes(r.status))) throw conflict("An exit request already exists.");
      const at=new Date().toISOString();
      const tasks=old?.tasks??(workspace.lifecycleSettings?.[1]??["Knowledge Transfer","Asset Return","Access Revocation","Payroll Settlement","Exit Interview","Final Documentation"]).map(name=>({name,done:false}));
      const saved:HrRecord={...old,id:old?.id??randomUUID(),kind:"onboarding",exit:true,employee:change.employee,requested:change.requested,day:change.day,exitType:change.exitType,detail:change.detail,status:change.status,actor:String(member.id),at,startedAt:old?.startedAt??at,tasks};
      if(old) records.splice(records.indexOf(old),1,saved);
      else records.push(saved);
    } else if(change.action==="lifecycle"){
      if(change.templateId&&(change.exit||!workspace.onboardingTemplates?.some(t=>t.id===change.templateId&&t.status==="Active"))) throw bad("Select an active onboarding template.");
      if(!workspace.members.some(m=>String(m.id)===change.employee&&m.status==="Active")) throw bad("Choose an active employee.");
      if(records.some(r=>r.kind==="onboarding"&&r.employee===change.employee&&r.status==="Pending"&&!!r.exit===change.exit)) throw conflict("A workflow is already active.");
      records.push({id:randomUUID(),kind:"onboarding",employee:change.employee,exit:change.exit,templateId:change.templateId,startedAt:new Date().toISOString(),day:change.day,detail:change.detail,actor:String(member.id),status:"Pending",at:new Date().toISOString(),tasks:change.tasks.map(name=>({name,done:false}))});
    } else if(change.action==="task"){
      const row=records.find(r=>r.kind==="onboarding"&&r.id===change.id);
      if(!row?.tasks?.[change.index]) throw missing();
      if(row.status==="Closed") throw conflict("Checklist already completed.");
      row.tasks[change.index].done=change.done;
      if(row.exit&&row.exitType&&row.status==="Pending") throw conflict("Approve the exit request first.");
      if(row.exit&&row.status==="Rejected") throw conflict("This exit request was rejected.");

      row.tasks[change.index].completedAt=change.done?new Date().toISOString():undefined;
      row.status=row.exit&&row.exitType?"Approved":"Pending";
      row.at=new Date().toISOString();
    } else if(change.action==="offer"){
      const items=workspace.offers??=[];
      const old=items.find(o=>o.id===change.id);
      if(change.id&&!old) throw missing();
      const value=change.value;
      const person=workspace.candidates?.find(c=>c.id===value.candidate);
      if(!person) throw bad("Select a workspace candidate.");
      const sent=["Sent","Accepted","Declined"].includes(value.status);
      if(sent&&!old?.sent&&value.status!=="Sent") throw bad("Mark the offer as sent first.");
      const today=todayInWorkspace();
      const saved={...value,id:old?.id??randomUUID(),name:person.name,email:person.email,created:old?.created??today,sent:sent?old?.sent??today:undefined};
      if(old) items.splice(items.indexOf(old),1,saved);
      else items.push(saved);
    } else if(change.action==="candidateEvent"){
      const candidateRow=workspace.candidates?.find(c=>c.id===change.id);
      if(!candidateRow) throw missing();
      if(change.type==="Stage") candidateRow.stage=candidate.shape.stage.parse(change.detail);
      candidateRow.at=new Date().toISOString();
      (candidateRow.events??=[]).push({type:change.type,detail:change.detail,at:candidateRow.at,actor:member.name});
    } else if(change.action==="candidates"){
      const items=workspace.candidates??=[];
      const old=items.find(c=>c.id===change.id);
      if(change.id&&(!old||change.rows.length!==1)) throw bad("Select one candidate.");
      for(const row of change.rows){
        if(items.some(c=>c!==old&&c.email.toLowerCase()===row.email.toLowerCase())) throw conflict("Candidate email already exists.");
        const saved={...old,...row,id:old?.id??randomUUID(),created:old?.created??old?.at??new Date().toISOString(),at:new Date().toISOString()};
        if(old) items.splice(items.indexOf(old),1,saved);
        else items.push(saved);
      }
    } else if(change.action==="opening"){
      const old=records.find(r=>r.kind==="position"&&r.id===change.id);
      if(change.id&&!old) throw missing();
      const day=todayInWorkspace();
      const row:HrRecord={id:randomUUID(),kind:"position",day,actor:String(member.id),...old,detail:change.detail,job:change.job,status:change.job.state==="Closed"?"Closed":"Pending",at:new Date().toISOString()};
      if(old) records.splice(records.indexOf(old),1,row);
      else records.push(row);
    } else if(change.action==="statutory"){
      workspace.statutory=(workspace.statutory??[]).filter(s=>s.year!==change.value.year);
      workspace.statutory.push(change.value);
    } else if(change.action==="generatePayslips"){
      const run=workspace.payrollRuns?.find(r=>r.period===change.period);
      if(!run||run.stage!==4) throw conflict("Complete payroll before generating payslips.");
      if(change.indices.some(i=>i>=run.lines.length)) throw bad("Invalid employee selection.");
      const slips=run.payslips??=[];
      for(const index of new Set(change.indices)){
        if(!slips.some(s=>s.index===index)) slips.push({index,at:new Date().toISOString(),actor:member.name});
      }
    } else if(change.action==="reviewPayroll"){
      const run=workspace.payrollRuns?.find(r=>r.period===change.period);
      if(!run||run.stage!==1) throw conflict("Payroll is not awaiting review.");
      if(change.indices.some(i=>i>=run.lines.length)) throw bad("Invalid employee selection.");
      if(change.decision==="return"){run.stage=0;run.reviewed=[];}
      else {
        run.reviewed=[...new Set([...(run.reviewed??[]),...change.indices])];
        if(change.decision==="approve"){
          if(run.reviewed.length!==run.lines.length) throw bad("Review all employees first.");
          run.stage=2;
        }
      }
      if(change.decision!=="review") (run.history??=[]).push({stage:run.stage,at:new Date().toISOString(),actor:member.name});
    } else if(change.action==="payrollRun"){
      const runs=workspace.payrollRuns??=[];
      const run=runs.find(r=>r.period===change.period);
      if(change.stage!==(run?.stage??0)+1 && !(change.stage===0 && !run?.stage)) throw conflict("Refresh payroll before continuing.");
      if(change.stage===2) throw bad("Approve payroll from Payroll Review.");
      if(run?.stage) run.stage=change.stage;
      else {
        const lines=workspace.members.filter(m=>m.status==="Active" && m.hrProfile?.salary && (!change.employees||change.employees.includes(String(m.id)))).map(m=>({
          employee:String(m.id),employeeId:m.employeeId,designation:m.title,
          name:m.name,gross:Math.round(m.hrProfile!.salary!*100/12)/100,deduction:workspace.payrollDeductions?.[String(m.id)]??0
        }));
        if(!lines.length || (change.employees && lines.length!==change.employees.length) || lines.some(l=>l.deduction>l.gross)) throw bad("Check employee salaries and deductions first.");
        if(run) runs.splice(runs.indexOf(run),1);
        runs.push({period:change.period,stage:change.stage,lines,history:run?.history});
      }
      const saved=runs.find(r=>r.period===change.period)!;
      (saved.history??=[]).push({stage:saved.stage,at:new Date().toISOString(),actor:member.name});
    } else if (change.action === "leavePolicy") {
      const items=workspace.leavePolicies??[...policies];
      const index=items.findIndex(p=>p.id===change.id);
      if(change.id && index<0) throw missing();
      if(items.some((p,i)=>i!==index && p.name.toLowerCase()===change.value.name.toLowerCase())) throw conflict("Policy name already exists.");
      const saved={...change.value,id:change.id??randomUUID()};
      if(index<0) items.push(saved);
      else items[index]=saved;
      workspace.leavePolicies=items;
    } else if (change.action === "leaveType") {
      const items=workspace.leaveTypes??[...defaults];
      const index=items.findIndex(t=>t.name===change.previous);
      if(change.previous && index<0) throw missing();
      const value=change.value;
      if(value && items.some((t,i)=>i!==index && t.name.toLowerCase()===value.name.toLowerCase())) throw conflict("Leave type already exists.");
      if(change.previous && change.previous!==value?.name && records.some(r=>r.leaveType===change.previous)) throw conflict("This type has existing requests. Deactivate it instead.");
      if(!value && index<0) throw bad("Select a leave type.");
      if(index<0 && value) items.push(value);
      else if(value) items[index]=value;
      else items.splice(index,1);
      workspace.leaveTypes=items;
    } else if (change.action === "leaveRequest") {
      if(!(workspace.leaveTypes??defaults).some(t=>t.active && t.name===change.leaveType)) throw bad("Select an active leave type.");
      if (!workspace.members.some(m=>String(m.id)===change.employee && m.status==="Active")) throw bad("Select an active employee.");
      const length = (Date.parse(change.end)-Date.parse(change.start))/86400000+1;
      if (length<1 || length>366) throw bad("Select a range of 1 to 366 days.");
      if (records.some(r=>r.kind==="leave" && r.employee===change.employee && r.status!=="Rejected" && r.day>=change.start && r.day<=change.end)) throw conflict("Leave already exists for this period.");
      const requestId=randomUUID();
      const at=new Date().toISOString();
      for(let i=0;i<length;i++) records.push({id:randomUUID(),requestId,kind:"leave",employee:change.employee,actor:String(member.id),day:new Date(Date.parse(change.start)+86400000*i).toISOString().slice(0,10),detail:change.detail,leaveType:change.leaveType,status:"Pending",at,submittedAt:at});
    } else if (change.action === "resolve") {
      const record = records.find(row => row.id === change.id);
      if (!record) throw missing();
      if(record.kind==="onboarding"&&record.tasks?.length) throw bad("Use the lifecycle checklist to complete this workflow.");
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
      if(record.kind==="leave"){
        const group=record.requestId?records.filter(r=>r.requestId===record.requestId):[record];
        for(const row of group){
          row.submittedAt ??= row.at;
          row.reviewedAt=new Date().toISOString();
          row.reviewer=member.name;
          row.status=change.status;
          row.at=row.reviewedAt;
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
