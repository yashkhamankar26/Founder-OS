import type { Response } from "express";

export function reply(response: Response, data: unknown, status = 200) {
  response.status(status).json({ data });
}
