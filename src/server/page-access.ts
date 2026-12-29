import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { AppError } from "./errors";
import { authorizePlanner, getUser, SESSION_COOKIE, type PlannerUser } from "./session";

/** The signed-in user, looked up once per request however many components ask. */
export const currentUser = cache(async () => getUser((await cookies()).get(SESSION_COOKIE)?.value));

/** The page version of the API's role check: sends people who may not be here somewhere useful. */
export const requirePlannerPage = cache(async (): Promise<PlannerUser> => {
  try {
    return await authorizePlanner(await currentUser(), "a planner page");
  } catch (error) {
    if (error instanceof AppError) redirect(error.status === 401 ? "/" : "/no-access");
    throw error;
  }
});
