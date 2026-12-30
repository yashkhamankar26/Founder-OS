import { z } from "zod";
import { conflict, missing } from "../../common/errors/app-error.js";
import { parse } from "../../common/middleware/validate-request.js";
import type { Database } from "../../config/database.js";
import type { SendMail } from "../../infrastructure/email/mailer.js";
import type { Organization } from "../organizations/organization.model.js";

export async function sendInvoiceReminder(db: Database, sendMail: SendMail, workspace: Organization, invoiceId: string) {
  const invoice = workspace.state.invoices?.value.find((row) => String(row.id) === invoiceId);
  if (!invoice) throw missing();
  const outstanding = invoice.amount - (invoice.paidAmount ?? 0);
  if (invoice.status === "Draft" || invoice.status === "Paid" || outstanding <= 0) throw conflict("The invoice has no payable balance.");
  const detail = workspace.state.invoiceDetails?.value[invoice.id];
  const customer = workspace.state.customers?.value.find((row) => row.company === invoice.client);
  const email = parse(z.email(), detail?.email || customer?.email);
  const key = "invoice-reminder:" + workspace._id + ":" + invoice.id;
  const now = new Date();
  try {
    await db.accountLimits.updateOne({ _id: key, expiresAt: { $lte: now } }, {
      $set: { expiresAt: new Date(+now + 60000) },
    }, { upsert: true });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000) throw conflict("Wait a minute before sending another reminder.");
    throw error;
  }
  try {
    await sendMail(email, "Payment reminder for invoice " + invoice.id,
      `${workspace.name} has an outstanding balance of INR ${outstanding.toFixed(2)} on invoice ${invoice.id}, due ${invoice.dueDate || "as agreed"}.\n\nContact ${workspace.name} if you have questions.`);
  } catch (failure) {
    await db.accountLimits.deleteOne({ _id: key });
    throw failure;
  }
}
