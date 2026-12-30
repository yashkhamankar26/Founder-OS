import { z } from "zod";
import { generalObject, id, monetary, records } from "../../common/utils/record-validation.js";

export const reconciliationSchema = z.object({
  entries: records({ amount: monetary, accountId: id }), history: z.array(generalObject).max(5000), imported: z.array(id).max(5000).optional(),
}).strict();
