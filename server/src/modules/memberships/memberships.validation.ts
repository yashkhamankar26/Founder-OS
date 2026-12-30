import { z } from "zod";
import { records, status, title } from "../../common/utils/record-validation.js";

export const membersSchema = records({
  name: title, email: z.email(), role: title, status: status("Active", "Pending", "Suspended"),
});

export type MemberInput = z.output<typeof membersSchema>[number];
