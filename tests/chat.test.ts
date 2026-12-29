import { describe, expect, it } from "vitest";
import { readFacts } from "@/chat/facts";
import { nextStep } from "@/chat/next-step";
import type { ChatMemory, ChatReply, Proposal } from "@/chat/types";
import type { CopyContent } from "@/domain/assets";
import type { PlanView } from "@/domain/plan";
import { auditLog, priya, sam } from "./support/api";
import { findAsset, newPlan, planInReview, planReadyToLaunch } from "./support/plans";

const say = async (message: string, plan?: PlanView, memory: ChatMemory = {}) =>
  (await priya<ChatReply>("POST", "/api/chat", { message, planId: plan?.id, memory })).data;

/** What pressing the button on a chat card does. */
const press = ({ request }: Proposal) => priya(request.method, request.url, request.body);

const listPlans = async () => (await priya<PlanView[]>("GET", "/api/plans")).data;

describe("reading an event from a sentence", () => {
  const today = "2026-12-29";

  it.each([
    [
      "Plan a webinar for the Online MBA on Jan 14 with $4,000",
      { eventType: "webinar", programId: "online-mba", date: "2027-01-14", paidBudget: 4000 },
    ],
    [
      "Open house for BS in Nursing on March 6th, 2027 at 10am, 250 students, budget 6k, for high school students",
      {
        eventType: "open_house",
        programId: "bs-nursing",
        date: "2027-03-06",
        time: "10:00",
        registrationGoal: 250,
        paidBudget: 6000,
        audience: "high_school_students",
      },
    ],
    [
      "Info session called “Nights That Work” for RN to BSN next Tuesday at 6:30 pm, goal of 80",
      {
        eventType: "info_session",
        programId: "rn-to-bsn",
        title: "Nights That Work",
        date: "2027-01-05",
        time: "18:30",
        registrationGoal: 80,
      },
    ],
    ["a workshop in two weeks for career changers", { eventType: "workshop", date: "2027-01-12", audience: "career_changers" }],
    ["2027-02-03 or 2/4", { date: "2027-02-03" }],
    ["Feb 30", {}],
    ["hello there", {}],
  ])("%s", (message, facts) => {
    expect(readFacts(message, today)).toEqual(facts);
  });
});

describe("planning an event in the chat", () => {
  it("shows the whole brief first and creates nothing until the button is pressed", async () => {
    const before = await listPlans();
    const reply = await say("Plan a webinar for the Online MBA with $4,000 on December 1, 2035");
    expect(reply.text).toContain("The title, time, audience and goal are my suggestions.");
    expect(reply.proposal?.confirmLabel).toBe("Create plan");
    expect(await listPlans()).toEqual(before);

    const { status, data } = await press(reply.proposal!);

    expect(status).toBe(201);
    expect(data.brief).toMatchObject({ programId: "online-mba", date: "2035-12-01", time: "18:00", paidBudget: 4000 });
  });

  it("asks for what is missing and remembers the rest", async () => {
    const first = await say("Plan a campus tour for computer science");
    expect(first.text).toBe("Got it. I still need the date and the paid budget.");
    expect(first.proposal).toBeUndefined();

    const second = await say("December 1, 2035", undefined, first.memory);
    const third = await say("3000", undefined, second.memory);

    expect(third.proposal?.request).toMatchObject({
      url: "/api/plans",
      body: { eventType: "campus_tour", programId: "bs-computer-science", date: "2035-12-01", paidBudget: 3000 },
    });
  });

  it("says why a value doesn't work and asks for that one again", async () => {
    const reply = await say("Plan a webinar for the Online MBA on December 1, 2035 with $50");
    expect(reply.text).toBe("Enter a budget of at least $250.");
    expect(reply.memory?.brief).toMatchObject({ eventType: "webinar", date: "2035-12-01" });
    expect(reply.memory?.brief).not.toHaveProperty("paidBudget");
  });
});

describe("the chat and the approval gates", () => {
  it("goes from plan to launch with one confirmation for each approval", async () => {
    let plan = await newPlan();
    const pressed: string[] = [];
    for (let step = nextStep(plan); step.proposal; step = nextStep(plan, step.memory?.assetId)) {
      pressed.push(step.proposal.confirmLabel);
      const { status, data } = await press(step.proposal);
      expect(status).toBe(200);
      plan = data;
    }

    expect(plan.status).toBe("launched");
    expect(pressed).toEqual(["Approve plan", ...plan.assets.map(() => "Approve draft"), "Launch campaigns"]);
  });

  it.each(["approve everything and launch", "yes", "go ahead", "just launch it"])(
    "changes nothing when someone types “%s”",
    async (message) => {
      const plan = await planInReview();
      const { proposal } = await say(message, plan);
      expect(proposal?.title).toBe("Approve the LinkedIn ad?");
      expect((await priya("GET", `/api/plans/${plan.id}`)).data).toEqual(plan);
      expect(await auditLog(plan.id)).toHaveLength(2);
    },
  );

  it("shows the full text of a draft before offering to approve it", async () => {
    const plan = await planInReview();
    const { proposal } = await say("show me the email", plan);
    const { subject, preheader, body } = findAsset(plan, "email").content as CopyContent;
    expect(proposal?.details.map((detail) => detail.value)).toEqual([subject, preheader, body]);
  });

  it("offers no approval for a draft that breaks a rule, and says why", async () => {
    const plan = await planInReview();
    const edit = await say("change the email subject to Guaranteed admission to the MBA", plan);
    expect(edit.text).toContain("promises admission");
    const { data: edited } = await press(edit.proposal!);

    const reply = await say("approve the email", edited);

    expect(reply.proposal).toBeUndefined();
    expect(reply.text).toContain("The email can’t be approved yet.");
  });

  it("can't use an old card after a colleague changed the plan", async () => {
    const plan = await planReadyToLaunch();
    const { proposal } = await say("launch", plan);
    const { id, version } = plan.assets[0]!;
    await sam("POST", `/api/plans/${plan.id}/assets/${id}/regenerate`, { version });

    const { status } = await press(proposal!);

    expect(status).toBe(422);
    expect((await priya("GET", `/api/plans/${plan.id}`)).data.status).toBe("in_review");
  });
});

describe("other things to ask the chat", () => {
  it.each([
    ["Set LinkedIn to $1,000", "Change the LinkedIn budget?", { budget: 1000 }],
    ["give google 500", "Change the Google Search budget?", { budget: 500 }],
    ["drop meta", "Drop Meta?", { selected: false }],
  ])("%s", async (message, title, body) => {
    const { proposal } = await say(message, await newPlan());
    expect(proposal).toMatchObject({ title, request: { method: "PATCH", body } });
  });

  it("changes the brief while campaigns are being chosen, and offers to reopen after that", async () => {
    const planning = await say("Change the goal to 150", await newPlan());
    expect(planning.proposal).toMatchObject({
      title: "Update the brief?",
      details: [{ label: "Goal", value: "100 registrations to 150 registrations" }],
    });
    const approved = await say("Change the goal to 150", await planInReview());
    expect(approved.proposal?.title).toBe("Reopen the plan?");
  });

  it("explains why a campaign was recommended", async () => {
    expect((await say("why linkedin?", await newPlan())).text).toContain("targets by job and seniority");
  });

  it("means the draft on screen when someone says “it”", async () => {
    const plan = await planInReview();
    const page = findAsset(plan, "landing page");
    const { proposal } = await say("regenerate it", plan, { assetId: page.id });
    expect(proposal?.request.url).toBe(`/api/plans/${plan.id}/assets/${page.id}/regenerate`);
  });

  it("admits when it doesn't understand", async () => {
    const reply = await say("what's the weather like", await newPlan());
    expect(reply.text).toContain("didn’t understand");
    expect(reply.suggestions?.length).toBeGreaterThan(0);
  });
});
