import { z } from "zod";
import { id, records, title } from "../../common/utils/record-validation.js";

export const importsSchema = records({ accountId: id, fileName: title, entries: z.number().int().nonnegative() });
