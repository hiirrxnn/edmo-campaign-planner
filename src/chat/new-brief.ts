import { ZodError, type core } from "zod";
import { briefSchema, parseBrief, type Brief } from "@/domain/brief";
import { recommendCampaigns, totalEstimate } from "@/domain/recommend";
import { joinWords } from "@/domain/text";
import { EVENT_TYPE_IDS, EVENT_TYPES, PROGRAM_IDS, PROGRAMS } from "@/domain/university";
import { readAmount } from "./facts";
import { createPlan } from "./proposals";
import type { ChatReply } from "./types";

/** What has to come from the user. Everything else gets a sensible suggestion. */
const ESSENTIALS = {
  eventType: "what kind of event it is",
  programId: "which program it’s for",
  date: "the date",
  paidBudget: "the paid budget",
} as const;

/** What gets a suggestion when the user leaves it out. */
const SUGGESTED = { title: "title", time: "time", audience: "audience", registrationGoal: "goal" } as const;

type Essential = keyof typeof ESSENTIALS;
type Known = Partial<Brief>;

const ANSWERS: Partial<Record<Essential, string[]>> = {
  eventType: EVENT_TYPE_IDS.map((id) => EVENT_TYPES[id].label),
  programId: PROGRAM_IDS.map((id) => PROGRAMS[id].name),
  paidBudget: ["$2,000", "$4,000", "$8,000"],
};

/** Collects a brief over one or more messages, then offers to create the plan. */
export function collectBrief(message: string, before: Known, facts: Known, now: Date): ChatReply {
  const known: Known = { ...before, ...facts };
  // A bare "4000" can only be the budget, the one question that needs a number.
  if (known.paidBudget === undefined && /^\s*\d[\d,.]*\s*k?\s*$/i.test(message)) known.paidBudget = readAmount(message);

  const problems = briefSchema.partial().safeParse(known).error?.issues;
  if (problems) return askAgain(known, problems);

  const missing = (Object.keys(ESSENTIALS) as Essential[]).filter((key) => known[key] === undefined);
  if (missing.length > 0) {
    const needed = joinWords(missing.map((key) => ESSENTIALS[key]));
    const nothingYet = Object.keys(known).length === 0;
    return {
      text: nothingYet ? `Tell me about the event: ${needed}.` : `Got it. I still need ${needed}.`,
      suggestions: ANSWERS[missing[0]!],
      memory: { brief: known },
    };
  }

  const draft = fillIn(known, now);
  try {
    const brief = parseBrief(draft, now);
    const mine = (Object.keys(SUGGESTED) as (keyof typeof SUGGESTED)[]).filter((key) => known[key] === undefined);
    const suggested = `The ${joinWords(mine.map((key) => SUGGESTED[key]))} ${mine.length === 1 ? "is my suggestion" : "are my suggestions"}.`;
    return {
      text: ["Here’s the brief.", ...(mine.length > 0 ? [suggested] : []), "You can still tell me what to change."].join(" "),
      proposal: createPlan(brief),
      memory: { brief: known },
    };
  } catch (error) {
    if (!(error instanceof ZodError)) throw error;
    return askAgain(known, error.issues);
  }
}

/** Says what is wrong with a value and forgets it, so the next message can replace it. */
function askAgain(known: Known, problems: core.$ZodIssue[]): ChatReply {
  const rejected = new Set(problems.map((problem) => String(problem.path[0])));
  return {
    text: problems.map((problem) => problem.message).join(" "),
    memory: { brief: Object.fromEntries(Object.entries(known).filter(([key]) => !rejected.has(key))) },
  };
}

function fillIn(known: Known, now: Date): Known {
  const event = EVENT_TYPES[known.eventType!];
  const program = PROGRAMS[known.programId!];
  const draft: Known = {
    title: event.defaultTitle(program.name),
    // Online events suit evenings, campus visits suit mornings.
    time: event.online ? "18:00" : "10:00",
    audience: program.usualAudience,
    ...known,
  };
  // Without a goal, aim for what the budget should bring, rounded down to a round number.
  const estimate = totalEstimate(recommendCampaigns(draft as Brief, now));
  return { registrationGoal: Math.max(1, Math.floor(estimate / 10) * 10), ...draft };
}
