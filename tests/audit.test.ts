import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb } from "@/server/db/client";
import { auditEvents } from "@/server/db/schema";
import { auditLog, priya, sam } from "./support/api";
import { findAsset, newPlan, planInReview, planReadyToLaunch } from "./support/plans";

describe("the audit log", () => {
  it("records who did what, in order, from brief to launch", async () => {
    const plan = await planReadyToLaunch();
    await sam("POST", `/api/plans/${plan.id}/launch`, { revision: plan.revision, confirm: true });

    const events = await auditLog(plan.id);

    expect(events.map((event) => event.action)).toEqual([
      "brief.created",
      "plan.approved",
      ...plan.assets.map(() => "asset.approved"),
      ...plan.options.map(() => "campaign.launched"),
      "plan.launched",
    ]);
    expect(events[0]).toMatchObject({ userName: "Priya Nair", userRole: "marketing", planTitle: plan.brief.title });
    expect(events.at(-1)).toMatchObject({ userName: "Sam Whitfield" });
    expect(Date.now() - Date.parse(events.at(-1)!.at)).toBeLessThan(60_000);
  });

  it("says what an edit changed", async () => {
    const plan = await newPlan();
    const option = plan.options[0]!;
    await priya("PATCH", `/api/plans/${plan.id}/options/${option.id}`, { budget: 1000, selected: false });
    await priya("PUT", `/api/plans/${plan.id}/brief`, { ...plan.brief, title: "MBA Night", paidBudget: 5000 });

    const summaries = (await auditLog(plan.id)).map((event) => event.summary);

    expect(summaries.slice(1)).toEqual([
      "Deselected LinkedIn",
      "Changed the LinkedIn budget from $1,360 to $1,000",
      `Changed the title from ${plan.brief.title} to MBA Night and the budget from $4,000 to $5,000. Campaigns were recommended again.`,
    ]);
  });

  it("records approvals that were blocked, and why", async () => {
    const plan = await planInReview();
    await priya("POST", `/api/plans/${plan.id}/launch`, { revision: plan.revision, confirm: true });

    const last = (await auditLog(plan.id)).at(-1);

    expect(last?.action).toBe("plan.launch_blocked");
    expect(last?.summary).toContain("8 drafts still need approval");
  });

  it("doesn't log a save that changes nothing", async () => {
    const plan = await planInReview();
    const email = findAsset(plan, "email");
    const before = await auditLog(plan.id);
    const { data } = await priya("PATCH", `/api/plans/${plan.id}/assets/${email.id}`, {
      version: email.version,
      content: email.content,
    });
    expect(findAsset(data, "email").version).toBe(email.version);
    expect(await auditLog(plan.id)).toEqual(before);
  });

  it("can't be rewritten, even with direct database access", async () => {
    const plan = await newPlan();
    const db = await getDb();
    const thisPlan = eq(auditEvents.planId, plan.id);
    const rejected = expect.objectContaining({ cause: expect.objectContaining({ message: "audit_events is append-only" }) });

    await expect(db.update(auditEvents).set({ userName: "Someone else" }).where(thisPlan)).rejects.toEqual(rejected);
    await expect(db.delete(auditEvents).where(thisPlan)).rejects.toEqual(rejected);
    expect(await auditLog(plan.id)).toHaveLength(1);
  });
});
