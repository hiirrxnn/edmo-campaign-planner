import { plannerRoute, readJson } from "@/server/http";
import { editOption } from "@/server/plans";

export const PATCH = plannerRoute<{ planId: string; optionId: string }>(async ({ user, params, request }) =>
  editOption(user, params.planId, params.optionId, await readJson(request)),
);
