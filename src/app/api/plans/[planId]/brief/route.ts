import { plannerRoute, readJson } from "@/server/http";
import { editBrief } from "@/server/plans";

export const PUT = plannerRoute<{ planId: string }>(async ({ user, params, request }) =>
  editBrief(user, params.planId, await readJson(request)),
);
