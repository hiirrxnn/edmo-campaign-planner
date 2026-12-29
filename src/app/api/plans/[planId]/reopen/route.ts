import { plannerRoute } from "@/server/http";
import { reopenPlan } from "@/server/plans";

export const POST = plannerRoute<{ planId: string }>(({ user, params }) => reopenPlan(user, params.planId));
