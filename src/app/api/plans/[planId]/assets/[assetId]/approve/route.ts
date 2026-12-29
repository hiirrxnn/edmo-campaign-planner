import { z } from "zod";
import { plannerRoute, readJson } from "@/server/http";
import { approveAsset } from "@/server/plans";

const bodySchema = z.object({ version: z.int() });

export const POST = plannerRoute<{ planId: string; assetId: string }>(async ({ user, params, request }) => {
  const { version } = bodySchema.parse(await readJson(request));
  return approveAsset(user, params.planId, params.assetId, version);
});
