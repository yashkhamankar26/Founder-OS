import { z } from "zod";
import { id, records, title } from "../../common/utils/record-validation.ts";

export const importsSchema = records({ accountId: id, fileName: title, entries: z.number().int().nonnegative() });
