import { z } from "zod";
import { generalObject, positive, records, status, title } from "../../common/utils/record-validation.ts";

export const invoicesSchema = records({
  client: title, amount: positive, status: status("Paid", "Overdue", "Pending", "Draft"),
  paidAmount: positive.optional(), balance: positive.optional(),
});

export const invoiceDetailsSchema = z.record(z.string().max(120), generalObject);
