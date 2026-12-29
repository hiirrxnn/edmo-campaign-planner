import { plannerRoute, readJson } from "@/server/http";
import { createPlan, listPlans } from "@/server/plans";

export const GET = plannerRoute(({ user }) => listPlans(user));

export const POST = plannerRoute(async ({ user, request }) => createPlan(user, await readJson(request)), {
  status: 201,
});
