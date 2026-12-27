import { z } from "zod";

export const id = z.union([z.string().min(1).max(120), z.number().int().nonnegative()]);
export type RecordId = z.output<typeof id>;
export const title = z.string().trim().min(1).max(200);
export const text = z.string().max(250);
export const monetary = z.number().finite().min(-1e12).max(1e12);
export const positive = monetary.min(0);
export const status = <Value extends string>(...values: Value[]) => z.enum(values);
export const generalObject = z.record(z.string(), z.unknown());

export function records<Shape extends z.ZodRawShape>(fields: Shape) {
  return z.array(z.looseObject({ ...fields, id })).max(5000).superRefine((rows, context) => {
    if (new Set(rows.map((row) => String(row.id))).size !== rows.length) {
      context.addIssue({ code: "custom", message: "Record IDs must be unique." });
    }
  });
}
