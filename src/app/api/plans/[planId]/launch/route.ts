import { z } from "zod";
import { plannerRoute, readJson } from "@/server/http";
import { launchPlan } from "@/server/plans";

// Launching can't be undone, so the caller has to say it means it.
const bodySchema = z.object({ revision: z.int(), confirm: z.literal(true, "Confirm the launch.") });

export const POST = plannerRoute<{ planId: string }>(async ({ user, params, request }) => {
  const { revision } = bodySchema.parse(await readJson(request));
  return launchPlan(user, params.planId, revision);
});
