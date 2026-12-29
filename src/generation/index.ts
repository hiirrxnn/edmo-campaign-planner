import Anthropic from "@anthropic-ai/sdk";
import type { TextGenerator } from "./generator";
import { createLlmGenerator } from "./llm";
import { templateGenerator } from "./template";

/** Uses the LLM when a key is configured, otherwise the offline templates. */
export function getTextGenerator(): TextGenerator {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  return apiKey ? createLlmGenerator(new Anthropic({ apiKey }), templateGenerator) : templateGenerator;
}
