import { ZodError } from "zod";
import { copyFields, toDraft } from "@/domain/assets";
import { parseBrief, type Brief } from "@/domain/brief";
import { CHANNELS } from "@/domain/channels";
import { checkAsset } from "@/domain/checks";
import { campusToday } from "@/domain/dates";
import { nextToReview, type PlanView } from "@/domain/plan";
import { readAmount, readChannel, readFacts, readTarget } from "./facts";
import { collectBrief } from "./new-brief";
import { nextStep, reviewAsset } from "./next-step";
import { editAsset, editBrief, editOption, regenerateAsset, reopenPlan, spreadBudget } from "./proposals";
import type { ChatMemory, ChatReply } from "./types";

interface ChatContext {
  /** The plan the user has open, if any. */
  plan: PlanView | null;
  memory: ChatMemory;
  now: Date;
}

const SAYS = {
  help: /^\s*(?:help|\?|what can (?:you|i) (?:do|say|ask).*)\s*$/i,
  cancel: /^\s*(?:cancel|never\s?mind|start over|forget it|stop)\b/i,
  yes: /^\s*(?:yes|yep|yeah|ok(?:ay)?|sure|confirm|do it|go ahead|sounds good)\b[\s.!]*$/i,
  planEvent: /\b(?:plan|create|set\s?up|start|organi[sz]e|host|run|promote)\s+(?:a|an|another|our|my|the)\b/i,
  anotherPlan: /\b(?:new|another|(?:create|start|make)\s+a)\s+(?:plan|event)\b/i,
  launch: /\blaunch\b|\bgo(?:ing)?\s+live\b|\bpublish\b/i,
  reopen: /\bre-?open\b|\bunlock\b/i,
  why: /\bwhy\b|\bexplain\b|\breasons?\b/i,
  regenerate: /\bregenerate\b|\brewrite\b|\bredo\b|\b(?:another|new|different)\s+(?:version|one)\b|\btry\s+again\b/i,
  spread: /\bspread\b|\brebalance\b|\bscale\s+(?:it\s+|them\s+)?down\b|\bfit\b.*\bbudget\b/i,
  drop: /\b(?:drop|remove|deselect|without|exclude|cut|skip)\b/i,
  add: /\b(?:add|include|select|bring\s+back|keep)\b/i,
  skip: /\bskip\b|\blater\b|\bnext\s+(?:one|draft)\b/i,
  approve: /\bapprove\b|\blooks?\s+good\b|\blgtm\b/i,
  show: /\b(?:show|open|read|see|review|preview)\b/i,
  next: /\bnext\b|\bstatus\b|\bwhere\s+(?:are|were)\s+we\b|\bcontinue\b|\bgo\s+on\b|\bwhat\s+now\b/i,
};

/**
 * Answers one chat message. It never changes anything: when the user asks for a
 * change, the reply carries a proposal, and the change happens only if they
 * press its button. Even "approve everything" leads to one card per approval.
 */
export function respond(message: string, { plan, memory, now }: ChatContext): ChatReply {
  if (SAYS.cancel.test(message)) return { text: "OK, I’ve let that go.", memory: {} };
  if (SAYS.help.test(message)) return help(plan);

  if (SAYS.yes.test(message)) return pointToTheButton(plan, memory, now);

  const facts = readFacts(message, campusToday(now));
  const mentionsEvent = facts.eventType !== undefined || facts.programId !== undefined;
  if (SAYS.anotherPlan.test(message) || (SAYS.planEvent.test(message) && mentionsEvent)) {
    return collectBrief(message, {}, facts, now);
  }
  if (!plan || memory.brief) return collectBrief(message, memory.brief ?? {}, facts, now);

  return (
    aboutDrafts(message, plan, memory) ?? aboutCampaigns(message, plan) ?? aboutPlan(message, plan, memory, facts, now)
  );
}

/** Typing "yes" shows the card again, because only its button may approve something. */
function pointToTheButton(plan: PlanView | null, memory: ChatMemory, now: Date): ChatReply {
  const reply = plan && !memory.brief ? nextStep(plan, memory.assetId) : collectBrief("", memory.brief ?? {}, {}, now);
  if (!reply.proposal) return reply;
  return { ...reply, text: "Please use the button to confirm, so that nothing is approved by accident." };
}

const LOCKED = "This plan is approved, so its brief and campaigns are locked. Reopening it discards the drafts.";

const locked = (plan: PlanView): ChatReply =>
  plan.status === "launched"
    ? { text: "These campaigns are already live, so they can’t be changed." }
    : { text: LOCKED, proposal: reopenPlan(plan) };

/** "Set LinkedIn to $1,000", "Drop Meta", "Why email?" */
function aboutCampaigns(message: string, plan: PlanView): ChatReply | null {
  if (SAYS.spread.test(message)) return plan.status === "planning" ? offer(spreadBudget(plan)) : locked(plan);

  const channel = readChannel(message);
  if (!channel) return null;
  const { name } = CHANNELS[channel];
  const option = plan.options.find((candidate) => candidate.channel === channel);
  const why = SAYS.why.test(message);
  const budget = readAmount(message);
  // While drafts are in review, "skip the email" and "show the email" are about the draft.
  const toggles = plan.status === "planning" && (SAYS.drop.test(message) || SAYS.add.test(message));
  if (budget === undefined && !why && !toggles) return null;

  if (!option) return { text: `I left ${name} out because it doesn’t suit this audience, budget or date.` };
  if (why) return { text: `${option.reason} It would reach: ${option.audience}.` };
  if (plan.status !== "planning") return locked(plan);
  if (budget !== undefined) {
    return budget === option.budget
      ? { text: `${name} already has that budget.` }
      : offer(editOption(plan, option, { budget }));
  }
  const selected = !SAYS.drop.test(message);
  return selected === option.selected
    ? { text: `${name} is already ${selected ? "in" : "out of"} the plan.` }
    : offer(editOption(plan, option, { selected }));
}

/** "Regenerate it", "Change the subject to …", "Skip it", "Approve the landing page" */
function aboutDrafts(message: string, plan: PlanView, memory: ChatMemory): ChatReply | null {
  if (plan.status !== "in_review") return null;
  if (SAYS.launch.test(message) || SAYS.reopen.test(message)) return null;

  const target = readTarget(message);
  const mentioned = target && plan.assets.find(({ kind, channel }) => kind === target.kind && channel === target.channel);
  const last = plan.assets.find((asset) => asset.id === memory.assetId);
  const asset = mentioned ?? (last?.status === "draft" ? last : nextToReview(plan, last?.id));
  if (!asset) return null;

  const edit = proposeCopyEdit(message, plan, asset);
  if (edit) return edit;
  if (SAYS.regenerate.test(message)) return { ...offer(regenerateAsset(plan, asset)), memory: { assetId: asset.id } };
  if (SAYS.skip.test(message)) return reviewAsset(plan, nextToReview(plan, asset.id) ?? asset);
  if (SAYS.approve.test(message)) {
    const reply = reviewAsset(plan, asset);
    const several = /\b(?:all|every\w*|both|them)\b/i.test(message);
    return several ? { ...reply, text: `I’ll take you through them one at a time. ${reply.text}` } : reply;
  }
  if (mentioned && SAYS.show.test(message)) return reviewAsset(plan, mentioned);
  return null;
}

function proposeCopyEdit(message: string, plan: PlanView, asset: PlanView["assets"][number]): ChatReply | null {
  const request = message.match(
    /\b(?:change|set|make|update|edit|replace)\s+(?:the\s+)?(.+?)\s+(?:to|with)\s+["“'‘]?(.+?)["”'’]?\s*$/i,
  );
  if (!request) return null;
  const [, what, text] = request as [string, string, string];
  if (asset.kind === "form") {
    return { text: "Edit the form in the Drafts step, where you can see its fields side by side.", memory: { assetId: asset.id } };
  }

  // "headline 2" beats "headline", and "text" is enough to mean "Primary text".
  const words = what.toLowerCase();
  const fields = copyFields(asset).map((field) => ({ ...field, name: field.label.toLowerCase() }));
  const field =
    fields.find(({ name }) => words.includes(name)) ??
    fields.find(({ name }) => words.includes(name.replace(/ \d$/, "").split(" ").at(-1)!));
  if (!field) return null;

  const content = { ...asset.content, [field.key]: text };
  const problems = checkAsset(toDraft(asset, content)).filter((issue) => issue.field === field.key);
  return {
    text:
      problems.length === 0
        ? "Here’s the change."
        : `I can save this, but the draft couldn’t be approved. ${problems.map((issue) => issue.message).join(" ")}`,
    proposal: editAsset(plan, asset, { label: field.label, before: asset.content[field.key] ?? "", after: text }, content),
    memory: { assetId: asset.id },
  };
}

/** Launching, reopening, changing the brief, and everything that means "what's next?" */
function aboutPlan(
  message: string,
  plan: PlanView,
  memory: ChatMemory,
  facts: Partial<Brief>,
  now: Date,
): ChatReply {
  if (SAYS.reopen.test(message)) {
    return plan.status === "planning" ? { text: "This plan is still open. You can change anything." } : locked(plan);
  }
  const next = nextStep(plan, memory.assetId);
  if (SAYS.launch.test(message)) {
    if (plan.gates.launch.open || plan.status === "launched") return next;
    // The closed gate explains itself, and the next step is what opens it.
    return { ...next, text: `Not yet. ${plan.gates.launch.reasons.join(" ")} ${next.text}` };
  }
  if (SAYS.approve.test(message)) return next;

  const changes = Object.keys(facts) as (keyof Brief)[];
  if (changes.some((key) => facts[key] !== plan.brief[key])) {
    if (plan.status !== "planning") return locked(plan);
    try {
      return {
        text: "This changes the brief, so I’ll recommend campaigns again. Budgets you adjusted will be replaced.",
        proposal: editBrief(plan, parseBrief({ ...plan.brief, ...facts }, now)),
      };
    } catch (error) {
      if (!(error instanceof ZodError)) throw error;
      return { text: error.issues.map((issue) => issue.message).join(" ") };
    }
  }
  if (SAYS.next.test(message) || SAYS.show.test(message)) return next;
  return { text: "I didn’t understand that. Here are some things I can do.", suggestions: examples(plan) };
}

const offer = (proposal: ChatReply["proposal"]): ChatReply => ({ text: "Here’s what I’ll do.", proposal });

function examples(plan: PlanView | null): string[] {
  switch (plan?.status) {
    case "planning":
      return ["What’s next?", "Set LinkedIn to $1,000", "Drop Meta", "Change the goal to 120", "Why email?"];
    case "in_review":
      return ["What’s next?", "Show the landing page", "Regenerate it", "Change the email subject to Join us live", "Launch"];
    default:
      return ["Plan a webinar for the Online MBA with $4,000"];
  }
}

const help = (plan: PlanView | null): ChatReply => ({
  text: "Tell me about an event and I’ll plan it, then I’ll take you through the campaigns, the drafts and the launch. I always ask before I change, approve or launch anything. You can say things like:",
  suggestions: examples(plan),
});
