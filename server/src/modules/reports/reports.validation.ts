import { z } from "zod";
import { records, status, title } from "../../common/utils/record-validation.ts";

export const reportsSchema = records({
  name: title, category: title, status: status("Ready", "Processing", "Failed", "Draft"),
  from: z.iso.date().optional(), to: z.iso.date().optional(), nextRunAt: z.iso.datetime().optional(),
  schedule: status("Weekly", "Monthly", "Quarterly").optional(), scheduleState: status("Draft", "Active").optional(),
  recipients: z.array(z.email()).max(30).optional(), accounts: z.array(z.string()).max(50).optional(),
  departments: z.array(z.string()).max(50).optional(),
});

export type Report = z.output<typeof reportsSchema>[number];
