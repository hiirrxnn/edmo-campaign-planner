import type { Brief } from "@/domain/brief";
import { campusToday } from "@/domain/dates";
import type { PlanView } from "@/domain/plan";
import { priya } from "./api";

export function daysFromNow(days: number): string {
  return campusToday(new Date(Date.now() + days * 86_400_000));
}

export const exampleBrief = (changes: Partial<Brief> = {}): Brief => ({
  eventType: "webinar",
  programId: "online-mba",
  title: "Inside the Online MBA",
  date: daysFromNow(30),
  time: "18:00",
  audience: "working_professionals",
  registrationGoal: 100,
  paidBudget: 4000,
  ...changes,
});

/** Sends a request that should work, and stops the test with the reason if it doesn't. */
async function ok(method: string, url: string, body?: unknown): Promise<PlanView> {
  const { status, data, error } = await priya(method, url, body);
  if (status >= 400) throw new Error(`${method} ${url} failed: ${JSON.stringify(error)}`);
  return data;
}

export const newPlan = (changes?: Partial<Brief>) => ok("POST", "/api/plans", exampleBrief(changes));

/** A plan whose campaigns are approved and whose drafts are waiting for review. */
export async function planInReview(changes?: Partial<Brief>): Promise<PlanView> {
  const plan = await newPlan(changes);
  return ok("POST", `/api/plans/${plan.id}/approve`, { revision: plan.revision });
}

/** A plan with every draft approved, ready to launch. */
export async function planReadyToLaunch(): Promise<PlanView> {
  let plan = await planInReview();
  for (const { id, version } of plan.assets) {
    plan = await ok("POST", `/api/plans/${plan.id}/assets/${id}/approve`, { version });
  }
  return plan;
}

export function findAsset(plan: PlanView, name: string): PlanView["assets"][number] {
  const asset = plan.assets.find((candidate) => candidate.name === name);
  if (!asset) throw new Error(`No ${name} in this plan`);
  return asset;
}
