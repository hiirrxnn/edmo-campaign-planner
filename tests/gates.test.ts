import { describe, expect, it } from "vitest";
import { launchGate } from "@/domain/plan";
import { auditLog, priya, sam } from "./support/api";
import { findAsset, newPlan, planInReview, planReadyToLaunch } from "./support/plans";

describe("approving the plan", () => {
  it("writes one draft per selected campaign, a landing page and a form", async () => {
    const plan = await newPlan();
    const [dropped, ...kept] = plan.options;
    const { data: smaller } = await priya("PATCH", `/api/plans/${plan.id}/options/${dropped!.id}`, { selected: false });

    const { status, data } = await priya("POST", `/api/plans/${plan.id}/approve`, { revision: smaller.revision });

    expect(status).toBe(200);
    expect(data.status).toBe("in_review");
    expect(data.approvedBy).toBe("Priya Nair");
    expect(data.assets.map((asset) => asset.channel ?? asset.kind)).toEqual([
      ...kept.map((option) => option.channel),
      "landing_page",
      "form",
    ]);
  });

  it("is blocked when the selected campaigns go over budget", async () => {
    const plan = await newPlan({ paidBudget: 4000 });
    const option = plan.options[0]!;
    const { data: edited } = await priya("PATCH", `/api/plans/${plan.id}/options/${option.id}`, {
      budget: option.budget + 500,
    });

    const { status, error } = await priya("POST", `/api/plans/${plan.id}/approve`, { revision: edited.revision });

    expect(status).toBe(422);
    expect(error?.reasons).toEqual(["The selected campaigns cost $4,500, which is $500 over the $4,000 budget."]);
    expect((await priya("GET", `/api/plans/${plan.id}`)).data.assets).toEqual([]);
  });

  it("is blocked when nothing is selected", async () => {
    let plan = await newPlan();
    for (const { id } of plan.options) {
      plan = (await priya("PATCH", `/api/plans/${plan.id}/options/${id}`, { selected: false })).data;
    }

    const { status, error } = await priya("POST", `/api/plans/${plan.id}/approve`, { revision: plan.revision });

    expect(status).toBe(422);
    expect(error?.reasons).toEqual(["Select at least one campaign."]);
  });

  it("is refused when someone else changed the plan in the meantime", async () => {
    const plan = await newPlan();
    await sam("PATCH", `/api/plans/${plan.id}/options/${plan.options[0]!.id}`, { budget: 100 });

    const { status, error } = await priya("POST", `/api/plans/${plan.id}/approve`, { revision: plan.revision });

    expect(status).toBe(409);
    expect(error?.code).toBe("out_of_date");
  });

  it("locks the campaigns until the plan is reopened, which discards the drafts", async () => {
    const plan = await planInReview();
    const change = ["PATCH", `/api/plans/${plan.id}/options/${plan.options[0]!.id}`, { budget: 100 }] as const;
    expect((await priya(...change)).status).toBe(409);

    const { data: reopened } = await priya("POST", `/api/plans/${plan.id}/reopen`);

    expect(reopened).toMatchObject({ status: "planning", assets: [], approvedBy: null });
    expect((await priya(...change)).status).toBe(200);
  });
});

describe("approving a draft", () => {
  it("is blocked by the server when a Google headline is over 30 characters", async () => {
    const plan = await planInReview();
    const ad = findAsset(plan, "Google Search ad");
    const url = `/api/plans/${plan.id}/assets/${ad.id}`;
    const content = { ...ad.content, headline1: "A".repeat(31) };
    const { data: edited } = await priya("PATCH", url, { version: ad.version, content });

    const { status, error } = await priya("POST", `${url}/approve`, { version: ad.version + 1 });

    expect(status).toBe(422);
    expect(error?.reasons).toEqual(["Headline 1 is 31 characters. The Google Search limit is 30, so cut 1."]);
    expect(findAsset(edited, "Google Search ad").status).toBe("draft");
  });

  it("is blocked by the server when the text promises admission", async () => {
    const plan = await planInReview();
    const page = findAsset(plan, "landing page");
    const url = `/api/plans/${plan.id}/assets/${page.id}`;
    const content = { ...page.content, subheadline: "Join us and get guaranteed admission." };
    await priya("PATCH", url, { version: page.version, content });

    const { status, error } = await priya("POST", `${url}/approve`, { version: page.version + 1 });

    expect(status).toBe(422);
    expect(error?.reasons[0]).toContain("promises admission");
  });

  it("is blocked by the server when the form has no email consent field", async () => {
    const plan = await planInReview();
    const form = findAsset(plan, "registration form");
    if (form.kind !== "form") throw new Error("Expected a form");
    const url = `/api/plans/${plan.id}/assets/${form.id}`;
    const fields = form.content.fields.filter((field) => field.type !== "email_consent");
    await priya("PATCH", url, { version: form.version, content: { ...form.content, fields } });

    const { status, error } = await priya("POST", `${url}/approve`, { version: form.version + 1 });

    expect(status).toBe(422);
    expect(error?.reasons).toEqual(["The form has no email consent field. Add one."]);
  });

  it("is refused for a version the user hasn't seen", async () => {
    const plan = await planInReview();
    const email = findAsset(plan, "email");
    const url = `/api/plans/${plan.id}/assets/${email.id}`;
    await sam("PATCH", url, { version: email.version, content: { ...email.content, subject: "A new subject" } });

    const { status, error } = await priya("POST", `${url}/approve`, { version: email.version });

    expect(status).toBe(409);
    expect(error?.code).toBe("out_of_date");
  });

  it.each(["editing", "regenerating"])("is taken away by %s it", async (change) => {
    const plan = await planReadyToLaunch();
    const post = findAsset(plan, "organic post");
    const url = `/api/plans/${plan.id}/assets/${post.id}`;
    expect(post.status).toBe("approved");
    expect(plan.gates.launch.open).toBe(true);

    const { data } =
      change === "editing"
        ? await priya("PATCH", url, { version: post.version, content: { post: "Join our webinar this month." } })
        : await priya("POST", `${url}/regenerate`, { version: post.version });

    const changed = findAsset(data, "organic post");
    expect(changed).toMatchObject({ status: "draft", version: post.version + 1, approvedBy: null });
    expect(changed.content).not.toEqual(post.content);
    expect(data.gates.launch.open).toBe(false);
  });
});

describe("launching", () => {
  const launch = (plan: { id: string; revision: number }) =>
    priya("POST", `/api/plans/${plan.id}/launch`, { revision: plan.revision, confirm: true });

  it("is blocked while any draft is unapproved, and names it", async () => {
    const plan = await planReadyToLaunch();
    const email = findAsset(plan, "email");
    const { data: edited } = await priya("PATCH", `/api/plans/${plan.id}/assets/${email.id}`, {
      version: email.version,
      content: { ...email.content, subject: "One last change" },
    });

    const { status, error } = await launch(edited);

    expect(status).toBe(422);
    expect(error?.reasons).toEqual(["1 draft still needs approval: email."]);
    expect((await priya("GET", `/api/plans/${plan.id}`)).data.status).toBe("in_review");
  });

  it("needs an explicit confirmation", async () => {
    const plan = await planReadyToLaunch();
    const { status, error } = await priya("POST", `/api/plans/${plan.id}/launch`, { revision: plan.revision });
    expect(status).toBe(400);
    expect(error?.fields).toEqual([{ field: "confirm", message: "Confirm the launch." }]);
  });

  it("goes live once, with a reference for every campaign", async () => {
    const plan = await planReadyToLaunch();

    const results = await Promise.all([launch(plan), launch(plan)]);

    expect(results.map((result) => result.status).sort()).toEqual([200, 422]);
    const { data: live } = await priya("GET", `/api/plans/${plan.id}`);
    expect(live).toMatchObject({ status: "launched", launchedBy: "Priya Nair" });
    expect(live.options.every((option) => option.campaignRef?.startsWith("SIM-"))).toBe(true);
    const launches = (await auditLog(plan.id)).filter((event) => event.action === "campaign.launched");
    expect(launches).toHaveLength(live.options.length);
  });

  it("freezes the plan and its drafts", async () => {
    const plan = await planReadyToLaunch();
    await launch(plan);
    const { id, version } = plan.assets[0]!;
    expect((await priya("POST", `/api/plans/${plan.id}/assets/${id}/regenerate`, { version })).status).toBe(409);
    expect((await priya("POST", `/api/plans/${plan.id}/reopen`)).status).toBe(409);
  });

  it("is blocked once the event has started", async () => {
    const plan = await planReadyToLaunch();
    const afterwards = new Date(Date.now() + 31 * 86_400_000);
    expect(launchGate(plan, afterwards).reasons).toEqual(["The event date has passed."]);
  });
});
