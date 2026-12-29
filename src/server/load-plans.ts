import { asc, desc, inArray, type SQL } from "drizzle-orm";
import { assetName, type AssetDraft } from "@/domain/assets";
import { estimateRegistrations } from "@/domain/channels";
import { checkAsset } from "@/domain/checks";
import { launchGate, planApprovalGate, type PlanView } from "@/domain/plan";
import type { Db } from "./db/client";
import { assets, campaignOptions, plans, users } from "./db/schema";

type PlanRow = typeof plans.$inferSelect;
type OptionRow = typeof campaignOptions.$inferSelect;
type AssetRow = typeof assets.$inferSelect;

/** Reads plans with everything the screens and gates need, most recently changed first. */
export async function loadPlans(db: Db, where?: SQL): Promise<PlanView[]> {
  const planRows = await db.select().from(plans).where(where).orderBy(desc(plans.updatedAt));
  if (planRows.length === 0) return [];
  const planIds = planRows.map((plan) => plan.id);

  const optionRows = await db
    .select()
    .from(campaignOptions)
    .where(inArray(campaignOptions.planId, planIds))
    .orderBy(asc(campaignOptions.position));
  const assetRows = await db
    .select()
    .from(assets)
    .where(inArray(assets.planId, planIds))
    .orderBy(asc(assets.position));
  const names = await loadNames(db, planRows, assetRows);

  const now = new Date();
  return planRows.map((plan) =>
    toPlanView(
      plan,
      optionRows.filter((option) => option.planId === plan.id),
      assetRows.filter((asset) => asset.planId === plan.id),
      names,
      now,
    ),
  );
}

async function loadNames(db: Db, planRows: PlanRow[], assetRows: AssetRow[]) {
  const ids = [
    ...planRows.flatMap((plan) => [plan.createdBy, plan.approvedBy, plan.launchedBy]),
    ...assetRows.map((asset) => asset.approvedBy),
  ].filter((id) => id !== null);
  const rows = await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, ids));
  return new Map(rows.map((row) => [row.id, row.name]));
}

/** Combines stored rows with everything derived from them: totals, check results and gates. */
function toPlanView(
  plan: PlanRow,
  optionRows: OptionRow[],
  assetRows: AssetRow[],
  names: Map<string, string>,
  now: Date,
): PlanView {
  const nameOf = (id: string | null) => (id ? (names.get(id) ?? "Unknown") : null);

  const options = optionRows.map((row) => ({
    id: row.id,
    channel: row.channel,
    audience: row.audience,
    reason: row.reason,
    budget: row.budget,
    costPerRegistration: row.costPerRegistration,
    selected: row.selected,
    campaignRef: row.campaignRef,
    estimatedRegistrations: estimateRegistrations(row.budget, row.costPerRegistration),
  }));
  const selected = options.filter((option) => option.selected);

  const view = {
    id: plan.id,
    status: plan.status,
    revision: plan.revision,
    brief: {
      eventType: plan.eventType,
      programId: plan.programId,
      title: plan.title,
      date: plan.date,
      time: plan.time,
      audience: plan.audience,
      registrationGoal: plan.registrationGoal,
      paidBudget: plan.paidBudget,
    },
    options,
    totals: {
      selected: selected.length,
      budget: selected.reduce((sum, option) => sum + option.budget, 0),
      estimatedRegistrations: selected.reduce((sum, option) => sum + option.estimatedRegistrations, 0),
    },
    assets: assetRows.map((row) => {
      // Validated by toDraft() when it was saved.
      const draft = { kind: row.kind, channel: row.channel, content: row.content } as AssetDraft;
      return {
        ...draft,
        id: row.id,
        version: row.version,
        variation: row.variation,
        status: row.status,
        writtenBy: row.writtenBy,
        approvedBy: nameOf(row.approvedBy),
        approvedAt: row.approvedAt?.toISOString() ?? null,
        name: assetName(draft),
        issues: checkAsset(draft),
      };
    }),
    createdBy: nameOf(plan.createdBy)!,
    approvedBy: nameOf(plan.approvedBy),
    approvedAt: plan.approvedAt?.toISOString() ?? null,
    launchedBy: nameOf(plan.launchedBy),
    launchedAt: plan.launchedAt?.toISOString() ?? null,
  };
  return { ...view, gates: { approvePlan: planApprovalGate(view), launch: launchGate(view, now) } };
}
