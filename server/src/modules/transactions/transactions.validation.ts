import { z } from "zod";
import { id, monetary, positive, records, status, text, title } from "../../common/utils/record-validation.ts";

export const transactionsSchema = records({
  description: title, amount: monetary, status: status("Completed", "Pending", "Failed"), kind: status("Income", "Expense"),
  date: z.string().min(1).max(40), category: text, method: text, accountId: z.string().min(1).max(120).optional(),
  postedByMemberId: id.optional(),
});

export const scheduledTransfersSchema = records({ fromId: id, toId: id, amount: positive, date: z.iso.date() });

export const transferSchema = z.object({
  id: z.string().min(1).max(100), fromId: z.string().min(1), toId: z.string().min(1), amount: positive,
  date: z.iso.date(), purpose: text.optional(), rail: text.optional(), notes: z.string().max(2000).optional(), schedule: z.boolean().default(false),
}).strict();

export type Transaction = z.output<typeof transactionsSchema>[number];
export type Transfer = z.output<typeof scheduledTransfersSchema>[number];
