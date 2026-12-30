import type { ErrorRequestHandler } from "express";
import { bad, HttpError } from "../errors/app-error.js";

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const result = error instanceof HttpError ? error
    : error.type === "entity.parse.failed" ? bad("Invalid JSON request.")
    : error.status === 413 ? new HttpError(413, "PAYLOAD_TOO_LARGE", "This upload is too large.")
    : new HttpError(500, "INTERNAL_ERROR", "The API could not complete this request.");
  if (result.status >= 500 && !(error instanceof HttpError)) {
    console.error(res.get("X-Request-Id"), error.code || error.name);
  }
  res.status(result.status).json({ error: { code: result.code, message: result.message }, requestId: res.get("X-Request-Id") });
};
