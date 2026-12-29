import { eq } from "drizzle-orm";
import { z } from "zod";
import { copyFields, toDraft, type AssetDraft, type AssetTarget } from "@/domain/assets";
import { describeBriefChanges, MAX_PAID_BUDGET, parseBrief, type Brief } from "@/domain/brief";
import { CHANNELS } from "@/domain/channels";
import { formatCount, formatMoney } from "@/domain/money";
import type { Gate, PlanView } from "@/domain/plan";
import { recommendCampaigns, splitBudget } from "@/domain/recommend";
import { joinWords } from "@/domain/text";
import { getTextGenerator } from "@/generation";
import { launchCampaign } from "./ad-platforms";
import { recordAudit, type AuditEntry } from "./audit";
import { getDb, type Db } from "./db/client";
import { assets, campaignOptions, plans } from "./db/schema";
import { BlockedError, notFound, outOfDate, wrongStage } from "./errors";
import { loadPlans } from "./load-plans";
import type { PlannerUser } from "./session";

/**
 * Every operation of the planner. The API routes, the pages and the chat all
 * go through these functions, so the rules can't be bypassed by choosing a
 * different way in:
 *
 * - Each takes a PlannerUser, which only the role check can produce.
 * - Each change runs in changePlan(), which locks the plan and logs the change
 *   in the same transaction.
 * - Approvals and launches name the version the user was looking at, so nobody
 *   approves something they haven't seen.
 */

export async function listPlans(_user: PlannerUser): Promise<PlanView[]> {
  return loadPlans(await getDb());
}

export async function getPlan(_user: PlannerUser, planId: string): Promise<PlanView> {
  return loadPlan(await getDb(), planId);
}

export async function createPlan(user: PlannerUser, input: unknown): Promise<PlanView> {
  const now = new Date();
  const brief = parseBrief(input, now);
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [plan] = await tx
      .insert(plans)
      .values({ ...brief, createdBy: user.id })
      .returning({ id: plans.id });
    await saveRecommendations(tx, plan!.id, brief, now);
    await recordAudit(tx, user, plan!.id, [
      { action: "brief.created", summary: `Created the brief “${brief.title}”`, detail: { after: brief } },
    ]);
    return loadPlan(tx, plan!.id);
  });
}

/** Changes the brief and recommends campaigns again, because the old ones answered a different brief. */
export async function editBrief(user: PlannerUser, planId: string, input: unknown): Promise<PlanView> {
  const now = new Date();
  const brief = parseBrief(input, now);
  return changePlan(user, planId, async (tx, plan) => {
    requirePlanning(plan);
    const changes = describeBriefChanges(plan.brief, brief);
    if (changes.length === 0) return [];
    await tx.update(plans).set(brief).where(eq(plans.id, planId));
    await tx.delete(campaignOptions).where(eq(campaignOptions.planId, planId));
    await saveRecommendations(tx, planId, brief, now);
    const changed = joinWords(changes.map(({ label, from, to }) => `the ${label.toLowerCase()} from ${from} to ${to}`));
    return [
      {
        action: "brief.edited",
        summary: `Changed ${changed}. Campaigns were recommended again.`,
        detail: { before: plan.brief, after: brief },
      },
    ];
  });
}

const optionChangeSchema = z.strictObject({
  selected: z.boolean().optional(),
  budget: z
    .int("Enter the budget in whole dollars.")
    .min(0, "A budget can't be negative.")
    .max(MAX_PAID_BUDGET, `Keep the budget to ${formatMoney(MAX_PAID_BUDGET)} or less.`)
    .optional(),
});

/** Selects or deselects a campaign, or changes its budget. */
export async function editOption(
  user: PlannerUser,
  planId: string,
  optionId: string,
  input: unknown,
): Promise<PlanView> {
  const change = optionChangeSchema.parse(input);
  return changePlan(user, planId, async (tx, plan) => {
    requirePlanning(plan);
    const option = plan.options.find((candidate) => candidate.id === optionId) ?? raise(notFound("campaign"));
    const { selected = option.selected, budget = option.budget } = change;
    const { name } = CHANNELS[option.channel];

    const entries: AuditEntry[] = [];
    if (selected !== option.selected) {
      entries.push({ action: "campaign.edited", summary: `${selected ? "Selected" : "Deselected"} ${name}` });
    }
    if (budget !== option.budget) {
      entries.push({
        action: "campaign.edited",
        summary: `Changed the ${name} budget from ${formatMoney(option.budget)} to ${formatMoney(budget)}`,
      });
    }
    await tx.update(campaignOptions).set({ selected, budget }).where(eq(campaignOptions.id, optionId));
    return entries;
  });
}

/** Shares the whole paid budget between the selected campaigns, keeping their proportions. */
export async function spreadBudget(user: PlannerUser, planId: string): Promise<PlanView> {
  return changePlan(user, planId, async (tx, plan) => {
    requirePlanning(plan);
    const selected = plan.options.filter((option) => option.selected);
    if (selected.length === 0) throw wrongStage("Select at least one campaign first.");
    // A campaign set to $0 still counts a little, or it could never get money back.
    const budgets = splitBudget(
      plan.brief.paidBudget,
      selected.map((option) => Math.max(option.budget, 1)),
    );
    for (const [i, option] of selected.entries()) {
      await tx.update(campaignOptions).set({ budget: budgets[i]! }).where(eq(campaignOptions.id, option.id));
    }
    const names = selected.map((option, i) => `${CHANNELS[option.channel].name} ${formatMoney(budgets[i]!)}`);
    return [
      {
        action: "campaign.edited",
        summary: `Spread ${formatMoney(plan.brief.paidBudget)} over the selected campaigns: ${names.join(", ")}`,
      },
    ];
  });
}

/** Approves the selected campaigns and writes their drafts. */
export async function approvePlan(user: PlannerUser, planId: string, revision: number): Promise<PlanView> {
  return loggingRefusals(user, planId, async () => {
    const plan = await getPlan(user, planId);
    if (plan.status !== "planning") throw wrongStage("This plan is already approved.");
    if (plan.revision !== revision) throw outOfDate("plan");
    requireOpen(plan.gates.approvePlan, "plan.approval_blocked", "The plan can't be approved yet.");

    // An LLM can take seconds to answer, so drafts are written before the transaction starts.
    const generator = getTextGenerator();
    const targets: AssetTarget[] = [
      ...plan.options.filter((option) => option.selected).map(({ channel }) => ({ kind: "ad" as const, channel })),
      { kind: "landing_page", channel: null },
      { kind: "form", channel: null },
    ];
    const drafts = await Promise.all(
      targets.map((target) => generator.generate({ target, brief: plan.brief, variation: 0 })),
    );

    return changePlan(user, planId, async (tx, current) => {
      // If anything changed while the drafts were being written, they answer an old plan.
      if (current.revision !== revision) throw outOfDate("plan");
      await tx.insert(assets).values(
        drafts.map(({ draft, writtenBy }, position) => ({
          planId,
          position,
          kind: draft.kind,
          channel: draft.channel,
          content: draft.content,
          writtenBy,
        })),
      );
      await tx
        .update(plans)
        .set({ status: "in_review", approvedBy: user.id, approvedAt: new Date() })
        .where(eq(plans.id, planId));
      const { selected, budget, estimatedRegistrations } = plan.totals;
      return [
        {
          action: "plan.approved",
          summary: `Approved ${formatCount(selected, "campaign")} for ${formatMoney(budget)}, estimated at ${formatCount(estimatedRegistrations, "registration")} against a goal of ${plan.brief.registrationGoal}`,
        },
      ];
    });
  });
}

/** Goes back to choosing campaigns. Drafts are discarded, because they belong to the old plan. */
export async function reopenPlan(user: PlannerUser, planId: string): Promise<PlanView> {
  return changePlan(user, planId, async (tx, plan) => {
    if (plan.status !== "in_review") throw wrongStage("Only a plan whose drafts are in review can be reopened.");
    await tx.delete(assets).where(eq(assets.planId, planId));
    await tx.update(plans).set({ status: "planning", approvedBy: null, approvedAt: null }).where(eq(plans.id, planId));
    return [
      {
        action: "plan.reopened",
        summary: `Reopened the plan and discarded ${formatCount(plan.assets.length, "draft")}`,
      },
    ];
  });
}

/** Saves a person's edit. A draft may be saved while it breaks a rule, but it loses any approval it had. */
export async function editAsset(
  user: PlannerUser,
  planId: string,
  assetId: string,
  version: number,
  content: unknown,
): Promise<PlanView> {
  return changePlan(user, planId, async (tx, plan) => {
    const asset = requireAsset(plan, assetId, version);
    const draft = toDraft(targetOf(asset), content);
    const changed = describeChanges(asset, draft);
    if (changed.length === 0) return [];
    await replaceContent(tx, asset, { content: draft.content, writtenBy: "person" });
    return [
      {
        action: "asset.edited",
        summary: `Edited the ${asset.name}: ${changed.join(", ")}${lostApproval(asset)}`,
        detail: { before: asset.content, after: draft.content },
      },
    ];
  });
}

/** Replaces a draft with a newly written one. */
export async function regenerateAsset(
  user: PlannerUser,
  planId: string,
  assetId: string,
  version: number,
): Promise<PlanView> {
  const plan = await getPlan(user, planId);
  const asset = requireAsset(plan, assetId, version);
  const variation = asset.variation + 1;
  const { draft, writtenBy } = await getTextGenerator().generate({
    target: targetOf(asset),
    brief: plan.brief,
    variation,
    previous: asset.content,
  });

  return changePlan(user, planId, async (tx, current) => {
    const latest = requireAsset(current, assetId, version);
    await replaceContent(tx, latest, { content: draft.content, writtenBy, variation });
    return [
      {
        action: "asset.regenerated",
        summary: `Regenerated the ${asset.name}${lostApproval(latest)}`,
        detail: { before: asset.content, after: draft.content },
      },
    ];
  });
}

/** Approves one draft, if it passes every check. */
export async function approveAsset(
  user: PlannerUser,
  planId: string,
  assetId: string,
  version: number,
): Promise<PlanView> {
  return loggingRefusals(user, planId, () =>
    changePlan(user, planId, async (tx, plan) => {
      const asset = requireAsset(plan, assetId, version);
      if (asset.status === "approved") return [];
      const problems = asset.issues.map((issue) => issue.message);
      requireOpen(
        { open: problems.length === 0, reasons: problems },
        "asset.approval_blocked",
        `The ${asset.name} can't be approved yet.`,
      );
      await tx
        .update(assets)
        .set({ status: "approved", approvedBy: user.id, approvedAt: new Date() })
        .where(eq(assets.id, assetId));
      return [{ action: "asset.approved", summary: `Approved the ${asset.name} (version ${asset.version})` }];
    }),
  );
}

/** Launches every selected campaign. Only possible once, and only when every draft is approved. */
export async function launchPlan(user: PlannerUser, planId: string, revision: number): Promise<PlanView> {
  return loggingRefusals(user, planId, () =>
    changePlan(user, planId, async (tx, plan) => {
      requireOpen(plan.gates.launch, "plan.launch_blocked", "The campaigns can't launch yet.");
      if (plan.revision !== revision) throw outOfDate("plan");

      const live: AuditEntry[] = [];
      for (const option of plan.options.filter((candidate) => candidate.selected)) {
        const campaignRef = launchCampaign(option.channel);
        await tx.update(campaignOptions).set({ campaignRef }).where(eq(campaignOptions.id, option.id));
        live.push({
          action: "campaign.launched",
          summary: `Launched ${CHANNELS[option.channel].name} with ${formatMoney(option.budget)} (${campaignRef})`,
        });
      }
      await tx
        .update(plans)
        .set({ status: "launched", launchedBy: user.id, launchedAt: new Date() })
        .where(eq(plans.id, planId));
      return [
        ...live,
        {
          action: "plan.launched",
          summary: `Launched ${formatCount(live.length, "campaign")} with a total budget of ${formatMoney(plan.totals.budget)}`,
        },
      ];
    }),
  );
}

// ---------------------------------------------------------------------------

async function loadPlan(db: Db, planId: string): Promise<PlanView> {
  const [plan] = await loadPlans(db, eq(plans.id, planId));
  return plan ?? raise(notFound("plan"));
}

/**
 * The only way to change an existing plan. In one transaction it locks the
 * plan, runs the change and logs it. The change has to return its audit
 * entries, so an unlogged change can't happen. Returning none means nothing
 * changed.
 */
async function changePlan(
  user: PlannerUser,
  planId: string,
  change: (tx: Db, plan: PlanView) => Promise<AuditEntry[]>,
): Promise<PlanView> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    await tx.select({ id: plans.id }).from(plans).where(eq(plans.id, planId)).for("update");
    const plan = await loadPlan(tx, planId);
    const entries = await change(tx, plan);
    if (entries.length === 0) return plan;
    await tx
      .update(plans)
      .set({ revision: plan.revision + 1, updatedAt: new Date() })
      .where(eq(plans.id, planId));
    await recordAudit(tx, user, planId, entries);
    return loadPlan(tx, planId);
  });
}

/** Logs an attempt that a gate refused. This happens after the transaction has rolled back. */
async function loggingRefusals<T>(user: PlannerUser, planId: string, attempt: () => Promise<T>): Promise<T> {
  try {
    return await attempt();
  } catch (error) {
    if (error instanceof BlockedError) {
      const { action, message, reasons } = error;
      await recordAudit(await getDb(), user, planId, [
        { action, summary: [message, ...reasons].join(" "), detail: { reasons } },
      ]);
    }
    throw error;
  }
}

function requireOpen(gate: Gate, action: BlockedError["action"], message: string): void {
  if (!gate.open) throw new BlockedError(action, message, gate.reasons);
}

function requirePlanning(plan: PlanView): void {
  if (plan.status !== "planning") throw wrongStage("This plan is approved. Reopen it to make changes.");
}

type AssetView = PlanView["assets"][number];

/** Finds an asset that may still change, in the version the user was looking at. */
function requireAsset(plan: PlanView, assetId: string, version: number): AssetView {
  const asset = plan.assets.find((candidate) => candidate.id === assetId) ?? raise(notFound("draft"));
  if (plan.status === "launched") throw wrongStage("These campaigns are live, so their drafts can't change.");
  if (asset.version !== version) throw outOfDate("draft");
  return asset;
}

/** Saves new text as the next version, which always takes the approval away. */
async function replaceContent(
  tx: Db,
  asset: AssetView,
  change: Pick<AssetView, "content" | "writtenBy"> & Partial<Pick<AssetView, "variation">>,
): Promise<void> {
  await tx
    .update(assets)
    .set({ ...change, version: asset.version + 1, status: "draft", approvedBy: null, approvedAt: null })
    .where(eq(assets.id, asset.id));
}

async function saveRecommendations(tx: Db, planId: string, brief: Brief, now: Date): Promise<void> {
  const options = recommendCampaigns(brief, now).map((option, position) => ({ ...option, planId, position }));
  await tx.insert(campaignOptions).values(options);
}

const targetOf = ({ kind, channel }: AssetDraft) => ({ kind, channel }) as AssetTarget;

const lostApproval = (asset: AssetView) => (asset.status === "approved" ? ". It needs approval again" : "");

/** The labels of the fields that differ, for the audit log. */
function describeChanges(before: AssetDraft, after: AssetDraft): string[] {
  const keys = changedKeys(before.content, after.content);
  if (before.kind === "form") {
    const labels: Record<string, string> = { heading: "heading", fields: "fields", submitLabel: "submit button" };
    return keys.map((key) => labels[key] ?? key);
  }
  const labels = new Map(copyFields(before).map((field) => [field.key, field.label.toLowerCase()]));
  return keys.map((key) => labels.get(key) ?? key);
}

function changedKeys<T extends object>(before: T, after: T): string[] {
  return Object.keys(after).filter(
    (key) => JSON.stringify(before[key as keyof T]) !== JSON.stringify(after[key as keyof T]),
  );
}

function raise(error: Error): never {
  throw error;
}
