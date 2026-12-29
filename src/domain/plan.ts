import type { AssetDraft } from "./assets";
import { assetName } from "./assets";
import { eventHasStarted, type Brief } from "./brief";
import { CHANNELS, type ChannelId } from "./channels";
import type { CheckIssue } from "./checks";
import { formatCount, formatMoney } from "./money";
import { joinWords } from "./text";

/**
 * planning  -> the brief is in and the user is choosing campaigns
 * in_review -> the plan is approved and drafts are being reviewed
 * launched  -> the campaigns are live and nothing can change
 */
export type PlanStatus = "planning" | "in_review" | "launched";

export interface CampaignOption {
  id: string;
  channel: ChannelId;
  audience: string;
  reason: string;
  budget: number;
  costPerRegistration: number;
  selected: boolean;
  /** Set at launch: the simulated ID the ad platform returned. */
  campaignRef: string | null;
}

export type Asset = AssetDraft & {
  id: string;
  /** Goes up on every change, so an approval can name exactly what was read. */
  version: number;
  /** How many times it has been regenerated. Picks the next template or tells the LLM to try again. */
  variation: number;
  status: "draft" | "approved";
  /** Who wrote the current text. */
  writtenBy: "template" | "llm" | "person";
  approvedBy: string | null;
  approvedAt: string | null;
};

/** Whether the next step is allowed, and if not, what is in the way. */
export interface Gate {
  open: boolean;
  reasons: string[];
}

export interface PlanTotals {
  selected: number;
  budget: number;
  estimatedRegistrations: number;
}

/** Everything a screen needs to show a plan. Every API change returns this. */
export interface PlanView {
  id: string;
  status: PlanStatus;
  /** Goes up on every change to the plan or its assets. */
  revision: number;
  brief: Brief;
  options: (CampaignOption & { estimatedRegistrations: number })[];
  totals: PlanTotals;
  assets: (Asset & { name: string; issues: CheckIssue[] })[];
  gates: { approvePlan: Gate; launch: Gate };
  createdBy: string;
  approvedBy: string | null;
  approvedAt: string | null;
  launchedBy: string | null;
  launchedAt: string | null;
}

const gate = (reasons: string[]): Gate => ({ open: reasons.length === 0, reasons });

export function planApprovalGate(plan: Pick<PlanView, "status" | "brief" | "options" | "totals">): Gate {
  if (plan.status !== "planning") return gate(["This plan is already approved."]);

  const reasons: string[] = [];
  if (plan.totals.selected === 0) reasons.push("Select at least one campaign.");

  const over = plan.totals.budget - plan.brief.paidBudget;
  if (over > 0) {
    reasons.push(
      `The selected campaigns cost ${formatMoney(plan.totals.budget)}, which is ${formatMoney(over)} over the ${formatMoney(plan.brief.paidBudget)} budget.`,
    );
  }
  for (const option of plan.options) {
    if (option.selected && option.budget === 0) {
      reasons.push(`Give ${CHANNELS[option.channel].name} a budget or deselect it.`);
    }
  }
  return gate(reasons);
}

export function launchGate(plan: Pick<PlanView, "status" | "brief" | "assets">, now: Date): Gate {
  if (plan.status === "planning") return gate(["Approve the plan first."]);
  if (plan.status === "launched") return gate(["These campaigns are already live."]);

  const reasons: string[] = [];
  const waiting = plan.assets.filter((asset) => asset.status !== "approved");
  if (plan.assets.length === 0) reasons.push("There are no drafts to launch.");
  if (waiting.length > 0) {
    reasons.push(
      `${formatCount(waiting.length, "draft still needs", "drafts still need")} approval: ${joinWords(waiting.map(assetName))}.`,
    );
  }
  // Checks run again here in case a rule changed after an asset was approved.
  for (const asset of plan.assets) {
    if (asset.status === "approved" && asset.issues.length > 0) {
      reasons.push(`The ${asset.name} no longer passes the checks: ${asset.issues[0]!.message}`);
    }
  }
  if (eventHasStarted(plan.brief, now)) reasons.push("The event date has passed.");
  return gate(reasons);
}

/** The next unapproved draft after a given one, starting over at the end of the list. */
export function nextToReview(plan: PlanView, afterId?: string): PlanView["assets"][number] | undefined {
  const position = plan.assets.findIndex((asset) => asset.id === afterId) + 1;
  return [...plan.assets.slice(position), ...plan.assets.slice(0, position)].find((asset) => asset.status === "draft");
}
