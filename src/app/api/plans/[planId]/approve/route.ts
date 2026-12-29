import { z } from "zod";
import { plannerRoute, readJson } from "@/server/http";
import { approvePlan } from "@/server/plans";

const bodySchema = z.object({ revision: z.int() });

export const POST = plannerRoute<{ planId: string }>(async ({ user, params, request }) => {
  const { revision } = bodySchema.parse(await readJson(request));
  return approvePlan(user, params.planId, revision);
});
