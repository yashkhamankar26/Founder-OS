import { Schema } from "mongoose";
import type { RecordId } from "../../common/utils/record-validation.js";
import { ledgerSchema } from "../accounts/account.model.js";
import type { ResourceState } from "./organization.validation.js";
import type { ExpenseDraft } from "../expenses/expense-submission.service.js";

import type { WorkflowState } from "../workflows/workflow.validation.js";
import type { AutomationState } from "../workflows/automation.validation.js";

export type Member = {
  hrProfile?: import("../../routes/hr.routes.js").HrProfile;
  hrDocuments?: import("../../routes/hr-documents.js").DocumentInfo[];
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
  hr?: import("../../routes/hr.routes.js").HrRecord[];
  departments?: { name: string; code?: string; description: string; head: string; created: string; archived: boolean }[];
  designations?: { name: string; code?: string; description: string; department: string; level: string; active: boolean }[];
  shiftAssignments?: {day:string;employee:string;shiftId:string|null;at:string;actor:string}[];
  shifts?: import("../../routes/hr.routes.js").Shift[];
  salaryAssignments?: import("../../routes/hr.routes.js").SalaryAssignment[];
  salaryStructures?: import("../../routes/hr.routes.js").SalaryStructure[];
  statutory?: import("../../routes/hr.routes.js").Statutory[];
  lifecycleSettings?: [string[],string[]];
  onboardingTemplates?: import("../../routes/hr.routes.js").OnboardingTemplate[];
  offers?: import("../../routes/hr.routes.js").Offer[];
  candidates?: import("../../routes/hr.routes.js").Candidate[];
  payrollRuns?: import("../../routes/hr.routes.js").PayrollRun[];
  payrollDeductions?: Record<string,number>;
  leavePolicies?: import("../../routes/hr.routes.js").LeavePolicy[];
  leaveTypes?: import("../../routes/hr.routes.js").LeaveType[];
  leaveAllocations?: import("../../routes/hr.routes.js").LeaveAllocation[];
  hrTeams?: import("../../routes/hr.routes.js").HrTeam[];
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
