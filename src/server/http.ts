import { ZodError } from "zod";
import { AppError, badRequest } from "./errors";
import { authorizePlanner, getUser, SESSION_COOKIE, type PlannerUser } from "./session";

/** What every failed request returns. */
export interface ErrorBody {
  code: string;
  message: string;
  /** Why a gate is closed, one line per reason. */
  reasons: string[];
  /** Which submitted fields are wrong. */
  fields: { field: string; message: string }[];
}

interface PlannerRequest<Params> {
  user: PlannerUser;
  params: Params;
  request: Request;
}

/**
 * Wraps every planner endpoint. The handler only runs for a signed-in user whose
 * role allows it, and anything it throws becomes a JSON error.
 */
export function plannerRoute<Params = object>(
  handler: (input: PlannerRequest<Params>) => Promise<unknown>,
  { status = 200 } = {},
) {
  return async (request: Request, context: { params: Promise<Params> }): Promise<Response> => {
    try {
      const attempt = `${request.method} ${new URL(request.url).pathname}`;
      const user = await authorizePlanner(await getUser(sessionToken(request)), attempt);
      const result = await handler({ user, params: await context.params, request });
      return Response.json(result, { status });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** Far more than any brief or draft needs. */
const MAX_BODY_CHARACTERS = 50_000;

export async function readJson(request: Request): Promise<unknown> {
  const body = await request.text();
  if (body.length > MAX_BODY_CHARACTERS) throw badRequest("That is too much text to save.");
  try {
    return JSON.parse(body);
  } catch {
    throw badRequest("Send the request body as JSON.");
  }
}

export function errorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    const { code, message, reasons, status } = error;
    return failure(status, { code, message, reasons, fields: [] });
  }
  if (error instanceof ZodError) {
    const fields = error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
    return failure(400, { code: "invalid", message: "Some fields need attention.", reasons: [], fields });
  }
  console.error(error);
  const message = "Something went wrong on our side. Try again.";
  return failure(500, { code: "unexpected", message, reasons: [], fields: [] });
}

const failure = (status: number, error: ErrorBody) => Response.json({ error }, { status });

function sessionToken(request: Request): string | undefined {
  const cookies = (request.headers.get("cookie") ?? "").split(";").map((cookie) => cookie.trim());
  return cookies.find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
}
