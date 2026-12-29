import { z } from "zod";
import { ModelError, type AskModel } from "./llm";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";

/**
 * Approving a plan asks for up to 8 drafts at once. On the free tier this model allows
 * 15 requests a minute, while the larger Flash models allow 5.
 */
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const TIMEOUT_MS = 30_000;
const RETRY_AFTER_MS = 1_500;

/** The parts of an answer we read. The text is in the "model_output" step. */
const answerSchema = z.object({
  status: z.string(),
  steps: z.array(
    z.object({
      type: z.string(),
      content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional(),
    }),
  ),
});

export function askGemini(apiKey: string, model = process.env.GEMINI_MODEL || DEFAULT_MODEL): AskModel {
  return async ({ system, task, schema }) => {
    const response = await send(apiKey, {
      model,
      system_instruction: system,
      input: task,
      generation_config: { thinking_level: "low" },
      response_format: { type: "text", mime_type: "application/json", schema: z.toJSONSchema(schema) },
      // Don't keep a copy of the conversation on Google's side.
      store: false,
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new ModelError(`Gemini answered ${response.status}: ${JSON.stringify(body)}`);

    const answer = answerSchema.safeParse(body).data;
    const output = answer?.steps.findLast((step) => step.type === "model_output");
    const text = output?.content?.map((part) => part.text ?? "").join("");
    // Any other status (failed, incomplete) means the JSON can't be trusted.
    if (answer?.status !== "completed" || !text) {
      throw new ModelError(`Gemini gave no complete answer (${answer?.status ?? "unknown format"}).`);
    }
    return text;
  };
}

/** Posts the request, and tries once more when Gemini is busy. */
async function send(apiKey: string, body: object): Promise<Response> {
  const post = () =>
    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  try {
    const response = await post();
    if (response.status !== 429 && response.status < 500) return response;
    await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
    return await post();
  } catch (error) {
    // fetch() throws when the network fails or the time is up.
    throw new ModelError(`Gemini can't be reached: ${error instanceof Error ? error.message : error}`);
  }
}
