import { copyFields, type AssetContent } from "@/domain/assets";
import { describeBrief, describeBriefChanges, type Brief } from "@/domain/brief";
import { CHANNELS } from "@/domain/channels";
import { landingPageUrl } from "@/domain/links";
import { formatCount, formatMoney } from "@/domain/money";
import type { PlanView } from "@/domain/plan";
import type { Proposal } from "./types";

/** The cards the chat can show. Each one describes a single request to the planner's API. */

type AssetView = PlanView["assets"][number];
type OptionView = PlanView["options"][number];

const planUrl = (plan: PlanView) => `/api/plans/${plan.id}`;
const assetUrl = (plan: PlanView, asset: AssetView) => `${planUrl(plan)}/assets/${asset.id}`;

export const createPlan = (brief: Brief): Proposal => ({
  title: "Create this plan?",
  details: describeBrief(brief),
  confirmLabel: "Create plan",
  tone: "primary",
  request: { method: "POST", url: "/api/plans", body: brief },
  done: `Created “${brief.title}”.`,
});

export const editBrief = (plan: PlanView, brief: Brief): Proposal => ({
  title: "Update the brief?",
  details: describeBriefChanges(plan.brief, brief).map(({ label, from, to }) => ({ label, value: `${from} to ${to}` })),
  confirmLabel: "Update brief",
  tone: "primary",
  request: { method: "PUT", url: `${planUrl(plan)}/brief`, body: brief },
  done: "Updated the brief and refreshed the recommendations.",
});

export function editOption(
  plan: PlanView,
  option: OptionView,
  change: { budget?: number; selected?: boolean },
): Proposal {
  const { name } = CHANNELS[option.channel];
  const url = `${planUrl(plan)}/options/${option.id}`;
  if (change.budget !== undefined) {
    const value = `${formatMoney(option.budget)} to ${formatMoney(change.budget)}`;
    return {
      title: `Change the ${name} budget?`,
      details: [{ label: "Budget", value }],
      confirmLabel: "Change budget",
      tone: "primary",
      request: { method: "PATCH", url, body: change },
      done: `${name} now has ${formatMoney(change.budget)}.`,
    };
  }
  return {
    title: change.selected ? `Add ${name}?` : `Drop ${name}?`,
    details: [
      { label: "Budget", value: formatMoney(option.budget) },
      { label: "Estimate", value: formatCount(option.estimatedRegistrations, "registration") },
    ],
    confirmLabel: change.selected ? `Add ${name}` : `Drop ${name}`,
    tone: "primary",
    request: { method: "PATCH", url, body: change },
    done: change.selected ? `Added ${name}.` : `Dropped ${name}.`,
  };
}

export const spreadBudget = (plan: PlanView): Proposal => ({
  title: "Fit the campaigns to the budget?",
  details: [
    { label: "Planned", value: formatMoney(plan.totals.budget) },
    { label: "Budget", value: formatMoney(plan.brief.paidBudget) },
  ],
  confirmLabel: "Fit to budget",
  tone: "primary",
  request: { method: "POST", url: `${planUrl(plan)}/spread-budget` },
  done: `The selected campaigns now add up to ${formatMoney(plan.brief.paidBudget)}.`,
});

export const approvePlan = (plan: PlanView): Proposal => ({
  title: `Approve ${formatCount(plan.totals.selected, "campaign")}?`,
  details: plan.options
    .filter((option) => option.selected)
    .map((option) => ({
      label: CHANNELS[option.channel].name,
      value: `${formatMoney(option.budget)}, about ${option.estimatedRegistrations}`,
    })),
  confirmLabel: "Approve plan",
  tone: "approve",
  request: { method: "POST", url: `${planUrl(plan)}/approve`, body: { revision: plan.revision } },
  done: "Approved the plan and wrote the drafts.",
});

export const reopenPlan = (plan: PlanView): Proposal => ({
  title: "Reopen the plan?",
  details: [{ label: "Discards", value: `${formatCount(plan.assets.length, "draft")} and their approvals` }],
  confirmLabel: "Reopen plan",
  tone: "primary",
  request: { method: "POST", url: `${planUrl(plan)}/reopen` },
  done: "Reopened the plan.",
});

/** The full text of a draft, so nobody approves something they can't read. */
export function describeAsset(asset: AssetView): Proposal["details"] {
  if (asset.kind !== "form") {
    return copyFields(asset).map(({ key, label }) => ({ label, value: asset.content[key] ?? "" }));
  }
  const { heading, fields, submitLabel } = asset.content;
  return [
    { label: "Heading", value: heading },
    ...fields.map((field) => ({
      label: field.type === "email_consent" ? "Consent box" : "Field",
      value: [field.label, field.options.length > 0 ? `(${field.options.join(", ")})` : ""].join(" ").trim(),
    })),
    { label: "Button", value: submitLabel },
  ];
}

export const approveAsset = (plan: PlanView, asset: AssetView): Proposal => ({
  title: `Approve the ${asset.name}?`,
  details: describeAsset(asset),
  confirmLabel: "Approve draft",
  tone: "approve",
  request: { method: "POST", url: `${assetUrl(plan, asset)}/approve`, body: { version: asset.version } },
  done: `Approved the ${asset.name}.`,
});

export const regenerateAsset = (plan: PlanView, asset: AssetView): Proposal => ({
  title: `Write a new ${asset.name}?`,
  details: [{ label: "Replaces", value: `Version ${asset.version}${asset.status === "approved" ? ", which is approved" : ""}` }],
  confirmLabel: "Regenerate",
  tone: "primary",
  request: { method: "POST", url: `${assetUrl(plan, asset)}/regenerate`, body: { version: asset.version } },
  done: `Wrote a new ${asset.name}.`,
});

export const editAsset = (
  plan: PlanView,
  asset: AssetView,
  field: { label: string; before: string; after: string },
  content: AssetContent,
): Proposal => ({
  title: `Edit the ${asset.name}?`,
  details: [
    { label: "Field", value: field.label },
    { label: "Now", value: field.before },
    { label: "New", value: field.after },
  ],
  confirmLabel: "Save change",
  tone: "primary",
  request: { method: "PATCH", url: assetUrl(plan, asset), body: { version: asset.version, content } },
  done: `Edited the ${asset.name}.`,
});

export const launchPlan = (plan: PlanView): Proposal => ({
  title: `Launch ${formatCount(plan.totals.selected, "campaign")}?`,
  details: [
    ...plan.options
      .filter((option) => option.selected)
      .map((option) => ({ label: CHANNELS[option.channel].name, value: formatMoney(option.budget) })),
    { label: "Total", value: formatMoney(plan.totals.budget) },
    { label: "Landing page", value: landingPageUrl(plan.brief) },
  ],
  confirmLabel: "Launch campaigns",
  tone: "approve",
  request: { method: "POST", url: `${planUrl(plan)}/launch`, body: { revision: plan.revision, confirm: true } },
  done: `Launched ${formatCount(plan.totals.selected, "campaign")}.`,
});
