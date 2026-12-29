import { plannerRoute } from "@/server/http";
import { getPlan } from "@/server/plans";

export const GET = plannerRoute<{ planId: string }>(({ user, params }) => getPlan(user, params.planId));
