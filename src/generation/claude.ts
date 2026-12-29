import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ModelError, type AskModel } from "./llm";

const DEFAULT_MODEL = "claude-opus-5-6";
const TIMEOUT_MS = 30_000;

/** Only the part of the SDK we use, so tests can pass a stand-in. */
export interface MessagesClient {
  beta: { messages: { create: Anthropic["beta"]["messages"]["create"] } };
}

export function askClaude(client: MessagesClient, model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL): AskModel {
  return async ({ system, task, schema }) => {
    try {
      const response = await client.beta.messages.create(
        {
          model,
          max_tokens: 8000,
          system,
          messages: [{ role: "user", content: task }],
          output_config: { effort: "low", format: zodOutputFormat(schema) },
          // If a safety classifier declines the request, the API retries it on another model.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
        },
        { timeout: TIMEOUT_MS, maxRetries: 1 },
      );
      // Any other stop reason (refusal, token limit) means the JSON can't be trusted.
      const text = response.content.findLast((block) => block.type === "text")?.text;
      if (response.stop_reason !== "end_turn" || !text) {
        throw new ModelError(`Claude gave no complete answer (${response.stop_reason}).`);
      }
      return text;
    } catch (error) {
      if (error instanceof Anthropic.APIError) throw new ModelError(error.message);
      throw error;
    }
  };
}
