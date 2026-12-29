import type { PlanView } from "@/domain/plan";

export const STEPS = ["campaigns", "drafts", "launch"] as const;
export type Step = (typeof STEPS)[number];

export const isStep = (value: unknown): value is Step => STEPS.includes(value as Step);

/** The step that needs attention, which is where the workspace opens. */
export function currentStep(plan: PlanView): Step {
  if (plan.status === "planning") return "campaigns";
  if (plan.status === "launched") return "launch";
  return plan.assets.every((asset) => asset.status === "approved") ? "launch" : "drafts";
}

/** Drafts and launch open up once the plan is approved. */
export const canOpen = (step: Step, plan: PlanView) => step === "campaigns" || plan.status !== "planning";
