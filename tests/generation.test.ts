import Anthropic from "@anthropic-ai/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import { assetName, type AssetTarget } from "@/domain/assets";
import { CHANNEL_IDS } from "@/domain/channels";
import { checkAsset } from "@/domain/checks";
import { AUDIENCE_IDS, EVENT_TYPE_IDS, EVENT_TYPES, PROGRAM_IDS, PROGRAMS } from "@/domain/university";
import { createLlmGenerator, type MessagesClient } from "@/generation/llm";
import { templateGenerator } from "@/generation/template";
import { exampleBrief } from "./support/plans";

const TARGETS: AssetTarget[] = [
  ...CHANNEL_IDS.map((channel) => ({ kind: "ad" as const, channel })),
  { kind: "landing_page", channel: null },
  { kind: "form", channel: null },
];
const googleAd: AssetTarget = { kind: "ad", channel: "google_search" };

describe("the template generator", () => {
  it("passes every check for every program, event, audience and variant", async () => {
    const failures: string[] = [];
    for (const programId of PROGRAM_IDS) {
      for (const eventType of EVENT_TYPE_IDS) {
        for (const audience of AUDIENCE_IDS) {
          const title = EVENT_TYPES[eventType].defaultTitle(PROGRAMS[programId].name);
          // A long weekday, month, day and time, so the text is as long as it gets.
          const brief = exampleBrief({ programId, eventType, audience, title, date: "2027-09-22", time: "10:30" });
          for (const target of TARGETS) {
            for (const variation of [0, 1, 2]) {
              const { draft } = await templateGenerator.generate({ target, brief, variation });
              failures.push(...checkAsset(draft).map((issue) => `${programId} ${eventType}: ${issue.message}`));
            }
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it.each(TARGETS.map((target) => [assetName(target), target] as const))("can write three different versions of the %s", async (_name, target) => {
    const brief = exampleBrief();
    const drafts = await Promise.all(
      [0, 1, 2].map((variation) => templateGenerator.generate({ target, brief, variation })),
    );
    expect(new Set(drafts.map(({ draft }) => JSON.stringify(draft.content))).size).toBe(3);
  });
});

describe("the LLM generator", () => {
  afterEach(() => vi.restoreAllMocks());

  const good = {
    headline1: "Online MBA Webinar",
    headline2: "Thu, Jan 14 at 6 PM ET",
    headline3: "Ask Faculty Anything",
    description1: "See how evening classes fit around work.",
    description2: "Free and online.",
  };

  /** Stands in for the API and plays back answers in order. */
  function fakeClaude(...answers: (object | Error)[]) {
    const create = vi.fn(async (_request: { messages: { content: string }[] }) => {
      const answer = answers.shift();
      if (answer instanceof Error) throw answer;
      if (answer && "stop_reason" in answer) return answer;
      return { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(answer) }] };
    });
    const generator = createLlmGenerator({ beta: { messages: { create } } } as unknown as MessagesClient, templateGenerator);
    return {
      prompts: () => create.mock.calls.map(([request]) => request.messages[0]!.content),
      write: () => generator.generate({ target: googleAd, brief: exampleBrief(), variation: 0 }),
    };
  }

  it("uses the model's text when it passes the checks", async () => {
    const claude = fakeClaude(good);
    expect(await claude.write()).toEqual({ draft: { ...googleAd, content: good }, writtenBy: "llm" });
    expect(claude.prompts()).toHaveLength(1);
  });

  it("sends back what the checks found and accepts a fixed draft", async () => {
    const claude = fakeClaude({ ...good, headline1: "Guaranteed Admission to the Online MBA" }, good);
    expect((await claude.write()).writtenBy).toBe("llm");
    expect(claude.prompts()[1]).toContain("Headline 1 is 38 characters");
    expect(claude.prompts()[1]).toContain("promises admission");
  });

  it.each([
    ["still breaks a rule after one repair", [{ ...good, headline1: "x".repeat(31) }, { ...good, headline1: "x".repeat(31) }]],
    ["leaves out a field", [{ headline1: "Online MBA Webinar" }]],
    ["declines to answer", [{ stop_reason: "refusal", content: [] }]],
    ["is cut off", [{ stop_reason: "max_tokens", content: [{ type: "text", text: '{"headline1":' }] }]],
    ["can't be reached", [new Anthropic.APIConnectionError({ message: "offline" })]],
  ])("falls back to the template when the model %s", async (_reason, answers) => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { draft, writtenBy } = await fakeClaude(...answers).write();
    expect(writtenBy).toBe("template");
    expect(checkAsset(draft)).toEqual([]);
  });
});
