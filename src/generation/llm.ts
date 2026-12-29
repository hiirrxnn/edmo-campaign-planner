import { z } from "zod";
import { assetName, contentSchema, copyFields, toDraft, type AssetDraft } from "@/domain/assets";
import { checkAsset, type CheckIssue } from "@/domain/checks";
import { formatFullDate, formatTime } from "@/domain/dates";
import { landingPageUrl } from "@/domain/links";
import { AUDIENCES, EVENT_TYPES, PROGRAMS, UNIVERSITY } from "@/domain/university";
import type { DraftRequest, TextGenerator } from "./generator";

const MAX_ATTEMPTS = 2;

const SYSTEM_PROMPT = `You write marketing copy for ${UNIVERSITY.name}, a US university. A person reviews every draft before it goes live.

- Use only the facts you are given. Do not invent names, statistics, rankings, prices, deadlines or quotes.
- Never promise or imply admission, a job, a salary, a scholarship or any other outcome.
- Stay within each field's character limit, counting spaces. Never cut a word short to make it fit. Say less instead.
- Write plainly and specifically to the audience. No hype and no exclamation marks.
- Open with what the reader wants to know or will get from the event, not with "Join us" or "Join our".
- The fields of one draft are shown together, so each must add something new.
- In emails, use {{first_name}} and {{registration_link}} as placeholders.
- Every form needs an "email" field and an "email_consent" field. The consent label says what the emails are about, and consent is never required.`;

/**
 * Sends one prompt to a model and returns the JSON text it answers with. Throws a
 * ModelError when there is no usable answer. Each provider has one: see claude.ts and gemini.ts.
 */
export type AskModel = (prompt: { system: string; task: string; schema: z.ZodType }) => Promise<string>;

/** The model gave no usable answer: its API failed, took too long or stopped early. */
export class ModelError extends Error {}

/** A draft that broke a rule, and what was wrong with it. */
interface Rejected {
  draft: AssetDraft;
  issues: CheckIssue[];
}

/**
 * Writes drafts with an LLM. Model output is treated like any other untrusted
 * input: it must match the content schema and pass the same checks a person's
 * edit has to pass. It gets one chance to fix what the checks found. After
 * that, or if the API fails, the fallback writer takes over, so approving a
 * plan never fails because an LLM had a bad day.
 */
export function createLlmGenerator(ask: AskModel, fallback: TextGenerator): TextGenerator {
  return {
    async generate(request) {
      let rejected: Rejected | undefined;
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const draft = await askForDraft(ask, request, rejected);
        if (!draft) break;
        const issues = checkAsset(draft);
        if (issues.length === 0) return { draft, writtenBy: "llm" };
        rejected = { draft, issues };
      }
      return fallback.generate(request);
    },
  };
}

async function askForDraft(ask: AskModel, request: DraftRequest, rejected?: Rejected): Promise<AssetDraft | null> {
  const { target } = request;
  try {
    const answer = await ask({
      system: SYSTEM_PROMPT,
      task: describeTask(request, rejected),
      schema: contentSchema(target),
    });
    return toDraft(target, JSON.parse(answer));
  } catch (error) {
    if (error instanceof ModelError || error instanceof SyntaxError || error instanceof z.ZodError) {
      console.warn(`LLM draft for ${assetName(target)} failed, using the template instead: ${error.message}`);
      return null;
    }
    throw error;
  }
}

function describeTask({ target, brief, previous }: DraftRequest, rejected?: Rejected): string {
  const program = PROGRAMS[brief.programId];
  const event = EVENT_TYPES[brief.eventType];
  const facts = {
    event: event.label,
    title: brief.title,
    date: formatFullDate(brief.date),
    time: formatTime(brief.time),
    place: event.online ? "Online" : "On campus",
    price: "Free",
    program: program.name,
    howItRuns: program.format,
    talkingPoints: program.topics,
    audience: AUDIENCES[brief.audience].label,
    landingPage: landingPageUrl(brief),
  };

  const parts = [`Write the ${assetName(target)}.`, `Facts:\n${JSON.stringify(facts, null, 2)}`];
  if (target.kind !== "form") {
    const limits = copyFields(target).map(({ key, label, limit }) => `${key} (${label}): at most ${limit} characters`);
    parts.push(`Fields:\n${limits.join("\n")}`);
  }
  if (previous) parts.push(`Take a clearly different angle from this earlier version:\n${JSON.stringify(previous)}`);
  if (rejected) {
    const problems = rejected.issues.map((issue) => issue.message).join("\n");
    parts.push(`Your last draft was rejected:\n${JSON.stringify(rejected.draft.content)}\nFix these problems:\n${problems}`);
  }
  return parts.join("\n\n");
}
