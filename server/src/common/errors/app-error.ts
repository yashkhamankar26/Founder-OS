export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const bad = (message: string) => new HttpError(400, "INVALID_INPUT", message);
export const denied = () =>
  new HttpError(403, "FORBIDDEN", "Your role does not allow this action.");
export const missing = () =>
  new HttpError(
    404,
    "NOT_FOUND",
    "This workspace or record could not be found.",
  );
export const unauthorized = () =>
  new HttpError(401, "UNAUTHENTICATED", "Sign in to continue.");
export const conflict = (message: string) => new HttpError(409, "CONFLICT", message);
