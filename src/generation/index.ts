import Anthropic from "@anthropic-ai/sdk";
import { askClaude } from "./claude";
import { askGemini } from "./gemini";
import type { TextGenerator } from "./generator";
import { createLlmGenerator } from "./llm";
import { templateGenerator } from "./template";

/** Uses an LLM when a key is configured, otherwise the offline templates. */
export function getTextGenerator(): TextGenerator {
  const { GEMINI_API_KEY, ANTHROPIC_API_KEY } = process.env;
  if (GEMINI_API_KEY) return createLlmGenerator(askGemini(GEMINI_API_KEY), templateGenerator);
  if (ANTHROPIC_API_KEY) {
    return createLlmGenerator(askClaude(new Anthropic({ apiKey: ANTHROPIC_API_KEY })), templateGenerator);
  }
  return templateGenerator;
}
