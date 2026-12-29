import type { ErrorBody } from "@/server/http";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: ErrorBody,
  ) {
    super(body.message);
  }
}

const OFFLINE: ErrorBody = {
  code: "offline",
  message: "The server didn't answer. Check your connection and try again.",
  reasons: [],
  fields: [],
};

/** Calls the planner's API. Throws an ApiError that is ready to show. */
export async function api<T>(method: string, url: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, OFFLINE);
  }
  // The session ran out. A full page load goes back to sign-in and clears what was on screen.
  if (response.status === 401) window.location.assign("/");
  const json = response.status === 204 ? undefined : await response.json();
  if (!response.ok) throw new ApiError(response.status, json.error);
  return json as T;
}

export const get = <T>(url: string) => api<T>("GET", url);

export function toErrorBody(error: unknown): ErrorBody {
  if (error instanceof ApiError) return error.body;
  throw error;
}
