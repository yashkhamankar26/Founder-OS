import { z } from "zod";
import { records, title } from "../../common/utils/record-validation.ts";
import { categorizationRulesSchema } from "../categorization-rules/categorization-rules.validation.ts";

export const categoriesSchema = z.object({ categories: records({ name: title }), rules: categorizationRulesSchema }).strict();
