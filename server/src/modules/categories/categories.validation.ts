import { z } from "zod";
import { records, title } from "../../common/utils/record-validation.js";
import { categorizationRulesSchema } from "../categorization-rules/categorization-rules.validation.js";

export const categoriesSchema = z.object({ categories: records({ name: title }), rules: categorizationRulesSchema }).strict();
