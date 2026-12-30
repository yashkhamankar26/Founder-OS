import { z } from "zod";
import { id, positive, records, status, text, title } from "../../common/utils/record-validation.js";

const expenseReview = z.object({
  memberId: id, status: status("Approved", "Rejected"), amount: positive, at: z.iso.datetime(),
});

export const expensesSchema = records({
  description: title, category: text, amount: positive, status: status("Approved", "Pending", "Rejected"),
  method: text, date: z.string().min(1).max(40), recurring: z.boolean(), reimbursable: z.boolean(),
  reviews: z.array(expenseReview).optional(),
  submittedAt: z.iso.datetime().optional(),
  reimbursement: z.object({ amount: positive, paidAt: z.iso.datetime() }).optional(),
  recordReimbursement: z.boolean().optional(),
});

export type Expense = z.output<typeof expensesSchema>[number];
