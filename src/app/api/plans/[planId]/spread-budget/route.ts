import { plannerRoute } from "@/server/http";
import { spreadBudget } from "@/server/plans";

export const POST = plannerRoute<{ planId: string }>(({ user, params }) => spreadBudget(user, params.planId));
