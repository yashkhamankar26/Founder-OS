import { z } from "zod";
import { positive, records, status, text, title } from "../../common/utils/record-validation.js";

export const customersSchema = records({
  company: title, contact: text, email: z.union([z.email(), z.literal("")]), status: status("Active", "Overdue", "Pending", "Inactive"),
  totalBilled: positive, outstanding: positive, paidInvoices: z.number().int().nonnegative(), overdueInvoices: z.number().int().nonnegative(),
});

export type CustomerRecord = z.output<typeof customersSchema>[number];
