import { z } from "zod";
import { plannerRoute, readJson } from "@/server/http";
import { editAsset } from "@/server/plans";

const bodySchema = z.object({ version: z.int(), content: z.unknown() });

export const PATCH = plannerRoute<{ planId: string; assetId: string }>(async ({ user, params, request }) => {
  const { version, content } = bodySchema.parse(await readJson(request));
  return editAsset(user, params.planId, params.assetId, version, content);
});
