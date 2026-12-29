import type { AuditAction } from "@/domain/audit";

/** An error with a message that is safe and useful to show to the user. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Extra lines, such as each reason a gate is closed. */
    readonly reasons: string[] = [],
  ) {
    super(message);
  }
}

/** A gate is closed. It names an audit action, because refused attempts are logged too. */
export class BlockedError extends AppError {
  constructor(
    readonly action: AuditAction,
    message: string,
    reasons: string[],
  ) {
    super(422, "blocked", message, reasons);
  }
}

export const badRequest = (message: string) => new AppError(400, "invalid", message);

export const notSignedIn = () => new AppError(401, "not_signed_in", "Sign in to continue.");

export const forbidden = () =>
  new AppError(403, "forbidden", "Your role can't use the Campaign Planner. Ask someone in Marketing for help.");

export const notFound = (what: string) => new AppError(404, "not_found", `That ${what} doesn't exist.`);

/** The caller was looking at an older version than the one stored. */
export const outOfDate = (what: string) =>
  new AppError(409, "out_of_date", `This ${what} changed since you opened it. Review the latest version and try again.`);

/** The step doesn't apply to the plan's current status. */
export const wrongStage = (message: string) => new AppError(409, "wrong_stage", message);
