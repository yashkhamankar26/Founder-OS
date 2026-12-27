import type { z } from "zod";
import { bad } from "../../common/errors/app-error.ts";
import { minor } from "../../common/utils/money.ts";
import type { invoicesSchema } from "../invoices/invoices.validation.ts";

export function checkInvoicePayments(invoices: z.output<typeof invoicesSchema>) {
  if (invoices.some((row) => minor(row.paidAmount ?? 0) > minor(row.amount))) {
    throw bad("A payment cannot exceed its invoice amount.");
  }
}
