import { z } from "zod";
import { monetary, positive, title } from "../../common/utils/record-validation.ts";

const key = z.string().trim().min(1).max(120);
const day = z.iso.date();
const note = z.string().trim().max(2000);
export const setupSteps = ["preferences", "accounts", "customers", "invoices", "recurring"] as const;
export const importTypes = ["customers", "invoices", "bank"] as const;
export const importInput = z.object({
  type: z.enum(importTypes), accountId: key.optional(), fileName: title.optional(),
  rows: z.array(z.object({ row: z.number().int().min(2), values: z.array(z.string().max(500)).max(8) })).min(1).max(300),
  excluded: z.array(z.number().int().min(2)).max(300).default([]),
}).strict().refine(({ rows }) => new Set(rows.map(({ row }) => row)).size === rows.length, "Each row number must be unique.");

export const obligation = z.object({
  label: title, amount: positive.gt(0), date: day, cadence: z.enum(["Once", "Weekly", "Monthly"]),
  expenseId: key.optional(),
}).strict();
export const scenario = z.object({
  name: title,
  receipts: z.array(z.object({ invoiceId: key, date: day }).strict()).max(100),
  spending: z.array(z.object({ label: title, date: day, amount: positive.gt(0) }).strict()).max(100),
}).strict().refine(({ receipts }) => new Set(receipts.map(({ invoiceId }) => invoiceId)).size === receipts.length, "Choose one date per invoice.");

export const reminderDraft = z.object({
  invoiceId: key, subject: z.string().trim().min(1).max(180).regex(/^[^\r\n]+$/), body: z.string().trim().min(1).max(4000),
}).strict();

export const workflowAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("setup"), step: z.enum(setupSteps), confirmed: z.boolean() }).strict(),
  z.object({ action: z.literal("obligation"), id: key, value: obligation.nullable() }).strict(),
  z.object({ action: z.literal("cover-obligation"), id: key, occurrence: day, transactionId: key }).strict(),
  z.object({ action: z.literal("scenario"), id: key, value: scenario.nullable() }).strict(),
  z.object({ action: z.literal("apply-date"), id: key, invoiceId: key }).strict(),
  z.object({ action: z.literal("opening-date"), accountId: key, date: day }).strict(),
  z.object({ action: z.literal("approval-limit"), amount: positive.nullable() }).strict(),
  z.object({ action: z.literal("follow-up"), invoiceId: key, assignee: key.nullable(), next: day.nullable(), promise: day.nullable(), contact: note }).strict(),
  z.object({ action: z.literal("payment"), id: key, invoiceId: key, amount: monetary.refine((value) => Math.abs(value) >= 0.01), date: day, accountId: key.optional(), matchId: key.optional(), bankEntryId: key.optional(), withholding: positive.optional(), method: title.optional(), reference: key.optional(), note }).strict(),
  z.object({ action: z.literal("expense-payment"), id: z.uuid(), expenseId: key, amount: positive.min(0.01), date: day, accountId: key, reference: key }).strict(),
  reminderDraft.extend({ action: z.literal("reminder"), id: key, reviewToken: z.string().max(100).optional() }).strict(),
  z.object({ action: z.literal("retry-reminder"), id: key }).strict(),
]);
export type WorkflowAction = z.output<typeof workflowAction>;
export type ImportInput = z.output<typeof importInput>;
export type Obligation = z.output<typeof obligation>;
export type Scenario = z.output<typeof scenario>;

export type WorkflowState = {
  setup: Partial<Record<typeof setupSteps[number], boolean>>;
  obligations: ({ id: string; paid?: { date: string; transactionId: string }[] } & Obligation)[];
  scenarios: ({ id: string } & Scenario)[];
  followUps: { invoiceId: string; assignee: string | null; next: string | null; promise: string | null; last?: string; notified?: string }[];
  reminders: { id: string; invoiceId: string; subject: string; body: string; to: string; status: "Sending" | "Sent" | "Failed" | "Needs review"; date: string }[];
  payments: { id: string; invoiceId: string; amount: number; date: string; matchId?: string; bankEntryId?: string; signature?: string }[];
  imports: { fingerprint: string; at: string; type: typeof importTypes[number]; count: number }[];
  activity: { id: string; at: string; actor: string; text: string; invoiceId?: string; approvalLimit?: { before: number | null; after: number | null } }[];
  approvalLimit?: number | null;
};
