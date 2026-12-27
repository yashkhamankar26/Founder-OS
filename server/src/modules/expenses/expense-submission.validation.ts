import { z } from "zod";

export const receiptLimit = 10 * 1024 * 1024;
export const expenseSubmissionJsonLimit = "14mb";
const draftFields = {
  title: z.string().trim().max(200),
  date: z.union([z.iso.date(), z.literal("")]),
  category: z.string().trim().max(120),
  amount: z.string().regex(/^(?:\d{1,12}(?:\.\d{0,2})?)?$/),
  method: z.string().trim().max(120),
  project: z.string().trim().max(120),
  notes: z.string().trim().max(500),
};

const receipt = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("upload"), name: z.string().min(1).max(255), data: z.string().max(Math.ceil(receiptLimit / 3) * 4 + 64) }).strict(),
  z.object({ kind: z.literal("draft") }).strict(),
  z.object({ kind: z.literal("previous") }).strict(),
]);

export const draftInput = z.object({
  fields: z.object(draftFields).strict(),
  revision: z.uuid().nullable(),
  resubmitId: z.string().min(1).max(120).optional(),
  receipt: receipt.optional(),
}).strict();

export const submissionInput = draftInput.extend({
  submissionId: z.uuid(),
  fields: z.object({
    ...draftFields,
    title: draftFields.title.min(1),
    date: z.iso.date(),
    category: draftFields.category.min(1),
    amount: draftFields.amount.refine((amount) => Number(amount) >= 0.01, "Enter an amount greater than zero."),
    method: draftFields.method.min(1),
  }).strict(),
});

export type ExpenseDraftInput = z.output<typeof draftInput>;
export type ExpenseSubmissionInput = z.output<typeof submissionInput>;
export type ExpenseDraftFields = ExpenseDraftInput["fields"];
