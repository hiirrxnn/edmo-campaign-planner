import { CHANNELS } from "@/domain/channels";
import { formatCount, formatMoney } from "@/domain/money";
import { nextToReview, type PlanView } from "@/domain/plan";
import { approveAsset, approvePlan, launchPlan, spreadBudget } from "./proposals";
import type { ChatReply } from "./types";

type AssetView = PlanView["assets"][number];

/**
 * Says where a plan stands and offers the next decision, one at a time. After a
 * change to a draft, pass its ID so the conversation stays on it until it is approved.
 */
export function nextStep(plan: PlanView, assetId?: string): ChatReply {
  if (plan.status === "planning") return chooseCampaigns(plan);
  if (plan.status === "launched") {
    return {
      text: `“${plan.brief.title}” is live. There is nothing left to do here.`,
      suggestions: ["Plan another event"],
    };
  }

  const current = plan.assets.find((asset) => asset.id === assetId);
  const asset = current?.status === "draft" ? current : nextToReview(plan, assetId);
  if (asset) return reviewAsset(plan, asset);
  if (!plan.gates.launch.open) return { text: plan.gates.launch.reasons.join(" ") };
  return {
    text: "Every draft is approved. Launching puts all of them live at once, and they can’t be changed here afterwards.",
    proposal: launchPlan(plan),
  };
}

export function reviewAsset(plan: PlanView, asset: AssetView): ChatReply {
  const memory = { assetId: asset.id };
  if (asset.status === "approved") {
    return { text: `${asset.approvedBy} approved the ${asset.name}. You can still ask me to regenerate it.`, memory };
  }
  if (asset.issues.length > 0) {
    const problems = asset.issues.map((issue) => issue.message).join(" ");
    return {
      text: `The ${asset.name} can’t be approved yet. ${problems}`,
      suggestions: ["Regenerate it", "Skip it"],
      memory,
    };
  }
  const approved = plan.assets.filter((other) => other.status === "approved").length;
  const progress =
    approved === 0 ? `There are ${plan.assets.length} drafts to review.` : `${approved} of ${plan.assets.length} drafts are approved.`;
  return {
    text: `${progress} This is the ${asset.name}.`,
    proposal: approveAsset(plan, asset),
    suggestions: ["Regenerate it", "Skip it"],
    memory,
  };
}

function chooseCampaigns(plan: PlanView): ChatReply {
  const { totals, brief, gates } = plan;
  const selected = plan.options.filter((option) => option.selected);
  if (!gates.approvePlan.open) {
    const overBudget = totals.budget > brief.paidBudget;
    return { text: gates.approvePlan.reasons.join(" "), proposal: overBudget ? spreadBudget(plan) : undefined };
  }
  const difference = totals.estimatedRegistrations - brief.registrationGoal;
  const verdict =
    difference >= 0
      ? `which covers your goal of ${brief.registrationGoal}`
      : `which is ${-difference} short of your goal of ${brief.registrationGoal}`;
  const [best] = selected;
  const last = selected.at(-1);
  return {
    text: `I’d run ${formatCount(selected.length, "campaign")} for ${formatMoney(totals.budget)}. Together they should bring about ${formatCount(totals.estimatedRegistrations, "registration")}, ${verdict}.`,
    proposal: approvePlan(plan),
    suggestions: [
      `Why ${CHANNELS[best!.channel].name}?`,
      ...(selected.length > 1 ? [`Drop ${CHANNELS[last!.channel].name}`] : []),
    ],
  };
}
