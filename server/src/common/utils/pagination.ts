import { z } from "zod";
import { parse } from "../middleware/validate-request.js";

const pagination = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export function paginate<Item>(items: readonly Item[], query: unknown) {
  const { page, limit } = parse(pagination, query);
  const offset = (page - 1) * limit;
  return { items: items.slice(offset, offset + limit), page, limit, total: items.length };
}
