import type { z } from "zod";
import { bad } from "../../common/errors/app-error.js";
import { minor } from "../../common/utils/money.js";
import type { invoicesSchema } from "../invoices/invoices.validation.js";

export function checkInvoicePayments(invoices: z.output<typeof invoicesSchema>) {
  if (invoices.some((row) => minor(row.paidAmount ?? 0) > minor(row.amount))) {
    throw bad("A payment cannot exceed its invoice amount.");
  }
}
