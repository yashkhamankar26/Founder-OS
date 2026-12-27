import { z } from "zod";

export const templates = ["expense", "collections", "commitments", "onboarding", "cash-risk", "briefing", "weekly-report"] as const;
export type Template = typeof templates[number];
const memberId = z.string().trim().min(1).max(120);
const automationFields = z.object({
  template: z.enum(templates),
  enabled: z.boolean(),
  version: z.number().int().nonnegative(),
  timezone: z.string().max(64).refine((zone) => {
    try { new Intl.DateTimeFormat("en", { timeZone: zone }); return true; } catch { return false; }
  }),
  hour: z.number().int().min(0).max(23),
  endHour: z.number().int().min(1).max(24),
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine((days) => new Set(days).size === days.length),
  threshold: z.number().min(0).max(1e12),
  leadDays: z.number().int().min(0).max(30),
  waitDays: z.number().int().min(1).max(30),
  assignee: memberId.optional(),
  fallback: memberId.optional(),
}).strict();
function validSchedule(input: { hour: number; endHour: number; template: Template; days: number[] }) {
  return input.endHour > input.hour && (input.template !== "weekly-report" || input.days.length === 1);
}
export const automationSettings = automationFields.refine(validSchedule,
  "Choose a working window with the end after the start and one weekday for a weekly report.");
export const automationProposalSettings = automationFields.omit({ version: true, assignee: true, fallback: true }).refine(validSchedule);

export type Rule = Omit<z.output<typeof automationSettings>, "version"> & {
  version: number;
  activatedAt: string;
  creator: string;
  lastScheduledDay?: string;
  actionId?: string;
};
export type Run = {
  id: string;
  template: Template;
  version: number;
  trigger: "schedule" | "business-change";
  rule: Rule;
  status: "Queued" | "Running" | "Succeeded" | "Failed" | "Cancelled";
  dueAt: string;
  attempts: number;
  lease?: string;
  leaseUntil?: string;
  finishedAt?: string;
  result?: string;
};
export type AutomationItem = {
  id: string;
  template: Template;
  version: number;
  assignee: string;
  title: string;
  detail: string;
  date: string;
  link?: string;
  done?: boolean;
};
export type AutomationState = {
  rules: Rule[];
  runs: Run[];
  items: AutomationItem[];
  confirmedActions?: { id: string; actor: string; at: string; template: Template; version: number; enabled: boolean }[];
};
