import { z } from "zod";
import { respond } from "@/chat/respond";
import { briefSchema } from "@/domain/brief";
import { plannerRoute, readJson } from "@/server/http";
import { getPlan } from "@/server/plans";

const bodySchema = z.object({
  message: z.string().trim().min(1).max(500, "Keep the message to 500 characters."),
  planId: z.string().optional(),
  memory: z.object({ brief: briefSchema.partial().optional(), assetId: z.string().optional() }).default({}),
});

/** Answers a chat message. This only reads: changes go through the other endpoints, after a confirmation. */
export const POST = plannerRoute(async ({ user, request }) => {
  const { message, planId, memory } = bodySchema.parse(await readJson(request));
  const plan = planId ? await getPlan(user, planId) : null;
  return respond(message, { plan, memory, now: new Date() });
});
