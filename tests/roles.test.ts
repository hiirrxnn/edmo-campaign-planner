import { describe, expect, it } from "vitest";
import type { AuditEvent } from "@/domain/audit";
import type { PlanView } from "@/domain/plan";
import { createSessionToken } from "@/server/session";
import { elena, endpoints, priya, visitor, withCookie } from "./support/api";
import { exampleBrief, newPlan, planReadyToLaunch } from "./support/plans";

// Signing in and out is the only thing everyone may do.
const plannerEndpoints = endpoints.filter(({ path }) => path !== "/api/session");

describe("every planner endpoint", () => {
  it("is covered here", () => {
    expect(plannerEndpoints.length).toBeGreaterThanOrEqual(13);
  });

  it.each(plannerEndpoints)("$method $path refuses an admissions advisor", async ({ method, path }) => {
    const { status, error } = await elena(method, path, method === "GET" ? undefined : {});
    expect(status).toBe(403);
    expect(error?.code).toBe("forbidden");
  });

  it.each(plannerEndpoints)("$method $path refuses a visitor who isn't signed in", async ({ method, path }) => {
    const { status, error } = await visitor(method, path, method === "GET" ? undefined : {});
    expect(status).toBe(401);
    expect(error?.code).toBe("not_signed_in");
  });
});

describe("an admissions advisor", () => {
  it("can't read or change a real plan, even with valid requests", async () => {
    const plan = await planReadyToLaunch();
    const { id, version } = plan.assets[0]!;

    const attempts = await Promise.all([
      elena("GET", `/api/plans/${plan.id}`),
      elena("POST", "/api/plans", exampleBrief()),
      elena("POST", `/api/plans/${plan.id}/assets/${id}/regenerate`, { version }),
      elena("POST", `/api/plans/${plan.id}/launch`, { revision: plan.revision, confirm: true }),
    ]);

    expect(attempts.map((attempt) => attempt.status)).toEqual([403, 403, 403, 403]);
    const { data: untouched } = await priya("GET", `/api/plans/${plan.id}`);
    expect(untouched).toEqual(plan);
  });

  it("leaves a trace in the audit log when turned away", async () => {
    await elena("POST", "/api/plans", exampleBrief());
    const { data: events } = await priya<AuditEvent[]>("GET", "/api/audit");
    expect(events.find((event) => event.action === "access.denied")).toMatchObject({
      userName: "Elena Torres",
      userRole: "advisor",
      summary: "Was refused access to POST /api/plans",
    });
  });
});

describe("the session cookie", () => {
  it("lets a marketing user in", async () => {
    const plan = await newPlan();
    const { status, data } = await priya<PlanView[]>("GET", "/api/plans");
    expect(status).toBe(200);
    expect(data.map(({ id }) => id)).toContain(plan.id);
  });

  it("can't be edited to become someone else", async () => {
    const [, expiry, signature] = createSessionToken("elena").split(".");
    const forged = withCookie(`priya.${expiry}.${signature}`);
    expect((await forged("GET", "/api/plans")).status).toBe(401);
  });

  it("stops working after it expires", async () => {
    const yesterday = withCookie(createSessionToken("priya", Date.now() - 86_400_000));
    expect((await yesterday("GET", "/api/plans")).status).toBe(401);
  });

  it("is only given to people who exist", async () => {
    expect((await visitor("POST", "/api/session", { userId: "nobody" })).status).toBe(404);
  });
});
