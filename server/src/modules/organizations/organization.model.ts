import { Schema } from "mongoose";
import type { RecordId } from "../../common/utils/record-validation.ts";
import { ledgerSchema } from "../accounts/account.model.ts";
import type { ResourceState } from "./organization.validation.ts";
import type { ExpenseDraft } from "../expenses/expense-submission.service.ts";

import type { WorkflowState } from "../workflows/workflow.validation.ts";
import type { AutomationState } from "../workflows/automation.validation.ts";

export type Member = {
  hrProfile?: import("../../routes/hr.routes.ts").HrProfile;
  hrDocuments?: import("../../routes/hr-documents.ts").DocumentInfo[];
  hrHistory?: { at: string; actor: string; detail: string }[];
  id: RecordId;
  userId?: string;
  name: string;
  email: string;
  role: string;
  status: "Active" | "Pending" | "Suspended";
  department?: string;
  title?: string;
  phone?: string;
  employeeId?: string;
  scope?: string;
  activities?: unknown[];
  expiry?: string;
  invitedAt?: Date;
  expiresAt?: Date;
  lastInviteAt?: Date;
  joinedDate?: string;
  joiningDate?: string;
  lastActive?: string;
  personal?: ResourceState;
  ownerNotificationReadIds?: string[];
  expenseDraft?: ExpenseDraft;
  employeeNotificationReadIds?: string[];
};

export type Organization = {
  hr?: import("../../routes/hr.routes.ts").HrRecord[];
  departments?: { name: string; code?: string; description: string; head: string; created: string; archived: boolean }[];
  designations?: { name: string; code?: string; description: string; department: string; level: string; active: boolean }[];
  shiftAssignments?: {day:string;employee:string;shiftId:string|null;at:string;actor:string}[];
  shifts?: import("../../routes/hr.routes.ts").Shift[];
  salaryAssignments?: import("../../routes/hr.routes.ts").SalaryAssignment[];
  salaryStructures?: import("../../routes/hr.routes.ts").SalaryStructure[];
  statutory?: import("../../routes/hr.routes.ts").Statutory[];
  lifecycleSettings?: [string[],string[]];
  onboardingTemplates?: import("../../routes/hr.routes.ts").OnboardingTemplate[];
  offers?: import("../../routes/hr.routes.ts").Offer[];
  candidates?: import("../../routes/hr.routes.ts").Candidate[];
  payrollRuns?: import("../../routes/hr.routes.ts").PayrollRun[];
  payrollDeductions?: Record<string,number>;
  leavePolicies?: import("../../routes/hr.routes.ts").LeavePolicy[];
  leaveTypes?: import("../../routes/hr.routes.ts").LeaveType[];
  leaveAllocations?: import("../../routes/hr.routes.ts").LeaveAllocation[];
  hrTeams?: import("../../routes/hr.routes.ts").HrTeam[];
  aiAudit?: { actionId: string; user: string; tool: string; recordId: string; at: string }[];
  _id: string;
  ownerId: string;
  name: string;
  members: Member[];
  state: ResourceState;
  workflow?: WorkflowState;
  automation?: AutomationState;
  version: number;
  teamVersion: number;
  createdAt: Date;
};

const organizationState = new Schema<ResourceState>({
  accounts: { value: ledgerSchema, version: Number },
}, { _id: false, strict: false });

export const organizationSchema = new Schema<Organization>({
  _id: String,
  ownerId: String,
  name: String,
  members: [Schema.Types.Mixed],
  state: organizationState,
  version: Number,
  teamVersion: Number,
  createdAt: Date,
}, { versionKey: false, autoIndex: false, autoCreate: false });

organizationSchema.index({ ownerId: 1 }, { unique: true });
organizationSchema.index({ "members.email": 1 });
organizationSchema.index({ "automation.rules.enabled": 1 }, { sparse: true });
