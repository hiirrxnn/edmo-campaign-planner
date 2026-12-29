import type { AssetContent, AssetDraft, AssetTarget } from "@/domain/assets";
import type { Brief } from "@/domain/brief";

export interface DraftRequest {
  target: AssetTarget;
  brief: Brief;
  /** 0 for the first draft, then one higher each time someone asks for another. */
  variation: number;
  /** The text being replaced, so a writer can produce something different. */
  previous?: AssetContent;
}

export interface GeneratedDraft {
  draft: AssetDraft;
  writtenBy: "template" | "llm";
}

/**
 * The one door to text generation. The rest of the app only knows this
 * interface, so writers can be swapped without touching the planner.
 */
export interface TextGenerator {
  generate(request: DraftRequest): Promise<GeneratedDraft>;
}
