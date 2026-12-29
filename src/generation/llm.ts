import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { assetName, contentSchema, copyFields, toDraft, type AssetDraft } from "@/domain/assets";
import { checkAsset, type CheckIssue } from "@/domain/checks";
import { formatFullDate, formatTime } from "@/domain/dates";
import { landingPageUrl } from "@/domain/links";
import { AUDIENCES, EVENT_TYPES, PROGRAMS, UNIVERSITY } from "@/domain/university";
import type { DraftRequest, TextGenerator } from "./generator";

const DEFAULT_MODEL = "claude-opus-5-6";
const MAX_ATTEMPTS = 2;
const TIMEOUT_MS = 30_000;

const SYSTEM_PROMPT = `You write marketing copy for ${UNIVERSITY.name}, a US university. A person reviews every draft before it goes live.

- Use only the facts you are given. Do not invent names, statistics, rankings, prices, deadlines or quotes.
- Never promise or imply admission, a job, a salary, a scholarship or any other outcome.
- Stay within each field's character limit, counting spaces.
- Write plainly and specifically to the audience. No hype and no exclamation marks.
- In emails, use {{first_name}} and {{registration_link}} as placeholders.
- Every form needs an "email" field and an "email_consent" field whose label says what the emails are about.`;

/** Only the part of the SDK we use, so tests can pass a stand-in. */
export interface MessagesClient {
  beta: { messages: { create: Anthropic["beta"]["messages"]["create"] } };
}

/**
 * Writes drafts with Claude. Model output is treated like any other untrusted
 * input: it must match the content schema and pass the same checks a person's
 * edit has to pass. It gets one chance to fix what the checks found. After
 * that, or if the API fails, the fallback writer takes over, so approving a
 * plan never fails because an LLM had a bad day.
 */
export function createLlmGenerator(
  client: MessagesClient,
  fallback: TextGenerator,
  model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
): TextGenerator {
  return {
    async generate(request) {
      let issues: CheckIssue[] = [];
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const draft = await askForDraft(client, model, request, issues);
        if (!draft) break;
        issues = checkAsset(draft);
        if (issues.length === 0) return { draft, writtenBy: "llm" };
      }
      return fallback.generate(request);
    },
  };
}

async function askForDraft(
  client: MessagesClient,
  model: string,
  request: DraftRequest,
  issues: CheckIssue[],
): Promise<AssetDraft | null> {
  try {
    const response = await client.beta.messages.create(
      {
        model,
        max_tokens: 8000,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: describeTask(request, issues) }],
        output_config: { effort: "low", format: zodOutputFormat(contentSchema(request.target)) },
        // If a safety classifier declines the request, the API retries it on another model.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      },
      { timeout: TIMEOUT_MS, maxRetries: 1 },
    );
    // Any other stop reason (refusal, token limit) means the JSON can't be trusted.
    const text = response.content.findLast((block) => block.type === "text")?.text;
    if (response.stop_reason !== "end_turn" || !text) return null;
    return toDraft(request.target, JSON.parse(text));
  } catch (error) {
    if (error instanceof Anthropic.APIError || error instanceof SyntaxError || error instanceof z.ZodError) {
      console.warn(`LLM draft for ${assetName(request.target)} failed, using the template instead: ${error.message}`);
      return null;
    }
    throw error;
  }
}

function describeTask({ target, brief, previous }: DraftRequest, issues: CheckIssue[]): string {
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
  if (issues.length > 0) {
    parts.push(`Your last draft was rejected. Fix these problems:\n${issues.map((issue) => issue.message).join("\n")}`);
  }
  return parts.join("\n\n");
}
