import { notFound } from "next/navigation";
import { cache } from "react";
import type { PlanView } from "@/domain/plan";
import { AppError } from "@/server/errors";
import { getPlan } from "@/server/plans";
import type { PlannerUser } from "@/server/session";

/** Loads a plan for a page, or shows the "not found" page. The page and its title share one lookup. */
export const loadPlanPage = cache(async (user: PlannerUser, planId: string): Promise<PlanView> => {
  try {
    return await getPlan(user, planId);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
});
