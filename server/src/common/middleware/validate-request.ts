import type { z } from "zod";
import { bad } from "../errors/app-error.js";

export function parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const field = result.error.issues[0];
    throw bad([field.path.join("."), field.message].filter(Boolean).join(" "));
  }
  return result.data;
}
