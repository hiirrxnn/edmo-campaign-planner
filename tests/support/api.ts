/// <reference types="vite/client" />
import type { AuditEvent } from "@/domain/audit";
import type { PlanView } from "@/domain/plan";
import type { ErrorBody } from "@/server/http";
import { createSessionToken, SESSION_COOKIE } from "@/server/session";

/**
 * Calls the API route files directly, choosing the file from the URL the way
 * Next.js does. Tests use the same paths, methods and cookies as the browser,
 * without starting a server.
 */

type Handler = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response>;

const files = import.meta.glob<Record<string, Handler>>("../../src/app/api/**/route.ts", { eager: true });

/** Every endpoint in the app, found by looking at the files. A new one is covered without editing a list. */
export const endpoints = Object.entries(files).flatMap(([file, handlers]) => {
  const path = file.replace("../../src/app", "").replace("/route.ts", "");
  return Object.entries(handlers).map(([method, handler]) => ({ method, path, handler }));
});

function matchPath(pattern: string, path: string): Record<string, string> | null {
  const names = [...pattern.matchAll(/\[(\w+)\]/g)].map((match) => match[1]!);
  const values = path.match(new RegExp(`^${pattern.replace(/\[\w+\]/g, "([^/]+)")}$`));
  return values && Object.fromEntries(names.map((name, i) => [name, values[i + 1]!]));
}

export interface ApiResult<T> {
  status: number;
  data: T;
  error: ErrorBody | undefined;
}

/** An API client that sends a raw session cookie, for testing bad ones. */
export function withCookie(cookie: string | null) {
  return async <T = PlanView>(method: string, url: string, body?: unknown): Promise<ApiResult<T>> => {
    const { pathname, href } = new URL(url, "http://localhost");
    for (const endpoint of endpoints) {
      const params = endpoint.method === method ? matchPath(endpoint.path, pathname) : null;
      if (!params) continue;
      const request = new Request(href, {
        method,
        headers: cookie === null ? {} : { cookie: `theme=dark; ${SESSION_COOKIE}=${cookie}` },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const response = await endpoint.handler(request, { params: Promise.resolve(params) });
      const json = await response.json();
      return { status: response.status, data: json, error: json.error };
    }
    throw new Error(`No route for ${method} ${pathname}`);
  };
}

export const signedInAs = (userId: string) => withCookie(createSessionToken(userId));

export const priya = signedInAs("priya");
export const sam = signedInAs("sam");
export const elena = signedInAs("elena");
export const visitor = withCookie(null);

export async function auditLog(planId: string): Promise<AuditEvent[]> {
  const { data } = await priya<AuditEvent[]>("GET", `/api/audit?planId=${planId}`);
  return data.toReversed();
}
