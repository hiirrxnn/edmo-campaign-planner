import Anthropic from "@anthropic-ai/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { assetName, type AssetTarget } from "@/domain/assets";
import { CHANNEL_IDS } from "@/domain/channels";
import { checkAsset } from "@/domain/checks";
import { AUDIENCE_IDS, EVENT_TYPE_IDS, EVENT_TYPES, PROGRAM_IDS, PROGRAMS } from "@/domain/university";
import { getTextGenerator } from "@/generation";
import { askClaude, type MessagesClient } from "@/generation/claude";
import { askGemini } from "@/generation/gemini";
import { createLlmGenerator, ModelError, type AskModel } from "@/generation/llm";
import { templateGenerator } from "@/generation/template";
import { exampleBrief } from "./support/plans";

const TARGETS: AssetTarget[] = [
  ...CHANNEL_IDS.map((channel) => ({ kind: "ad" as const, channel })),
  { kind: "landing_page", channel: null },
  { kind: "form", channel: null },
];
const googleAd: AssetTarget = { kind: "ad", channel: "google_search" };

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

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

/** Google Search copy that passes every check. */
const good = {
  headline1: "Online MBA Webinar",
  headline2: "Thu, Jan 14 at 6 PM ET",
  headline3: "Ask Faculty Anything",
  description1: "See how evening classes fit around work.",
  description2: "Free and online.",
};

describe("the LLM generator", () => {
  /** Stands in for a model and plays back answers in order. */
  function fakeModel(...answers: (object | string | Error)[]) {
    const ask = vi.fn<AskModel>(async () => {
      const answer = answers.shift();
      if (answer instanceof Error) throw answer;
      return typeof answer === "string" ? answer : JSON.stringify(answer);
    });
    return {
      tasks: () => ask.mock.calls.map(([prompt]) => prompt.task),
      write: () =>
        createLlmGenerator(ask, templateGenerator).generate({ target: googleAd, brief: exampleBrief(), variation: 0 }),
    };
  }

  it("uses the model's text when it passes the checks", async () => {
    const model = fakeModel(good);
    expect(await model.write()).toEqual({ draft: { ...googleAd, content: good }, writtenBy: "llm" });
    expect(model.tasks()).toHaveLength(1);
  });

  it("sends a rejected draft back with its problems, and accepts a fixed one", async () => {
    const model = fakeModel({ ...good, headline1: "Guaranteed Admission to the Online MBA" }, good);
    expect((await model.write()).writtenBy).toBe("llm");
    const [, repair] = model.tasks();
    expect(repair).toContain('"headline1":"Guaranteed Admission to the Online MBA"');
    expect(repair).toContain("Headline 1 is 38 characters");
    expect(repair).toContain("promises admission");
  });

  it.each([
    ["still breaks a rule after one repair", [{ ...good, headline1: "x".repeat(31) }, { ...good, headline1: "x".repeat(31) }]],
    ["leaves out a field", [{ headline1: "Online MBA Webinar" }]],
    ["doesn't answer in JSON", ["Here is your ad!"]],
    ["gives no usable answer", [new ModelError("offline")]],
  ])("falls back to the template when the model %s", async (_reason, answers) => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { draft, writtenBy } = await fakeModel(...answers).write();
    expect(writtenBy).toBe("template");
    expect(checkAsset(draft)).toEqual([]);
  });
});

const prompt = { system: "Write plainly.", task: "Write the ad.", schema: z.object({ headline: z.string() }) };
const text = '{"headline":"Online MBA Webinar"}';

describe("asking Claude", () => {
  const ask = (answer: object | Error) => {
    const create = async () => {
      if (answer instanceof Error) throw answer;
      return answer;
    };
    return askClaude({ beta: { messages: { create } } } as unknown as MessagesClient)(prompt);
  };

  it("returns the text of a finished answer", async () => {
    expect(await ask({ stop_reason: "end_turn", content: [{ type: "text", text }] })).toBe(text);
  });

  it.each([
    ["declines to answer", { stop_reason: "refusal", content: [] }],
    ["is cut off", { stop_reason: "max_tokens", content: [{ type: "text", text: '{"headline":' }] }],
    ["can't be reached", new Anthropic.APIConnectionError({ message: "offline" })],
  ])("throws a ModelError when it %s", async (_reason, answer) => {
    await expect(ask(answer)).rejects.toThrow(ModelError);
  });
});

describe("asking Gemini", () => {
  /** Stands in for the network and plays back answers in order. */
  function fakeNetwork(...answers: (() => Response)[]) {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => answers.shift()!());
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }
  const answer = (status: string, output: string) => () =>
    Response.json({ status, steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text: output }] }] });
  const refuse = (status: number) => () => Response.json({ error: { message: "No." } }, { status });
  const offline = () => {
    throw new TypeError("fetch failed");
  };

  it("sends the key in a header and asks for JSON that fits the schema", async () => {
    const fetch = fakeNetwork(answer("completed", text));

    expect(await askGemini("test-key")(prompt)).toBe(text);

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).not.toContain("test-key");
    expect(init.headers).toMatchObject({ "x-goog-api-key": "test-key" });
    expect(JSON.parse(init.body as string)).toMatchObject({
      system_instruction: "Write plainly.",
      input: "Write the ad.",
      response_format: { mime_type: "application/json", schema: { required: ["headline"] } },
      store: false,
    });
  });

  it("tries once more when Gemini is busy", async () => {
    vi.useFakeTimers();
    const fetch = fakeNetwork(refuse(429), answer("completed", text));
    const [result] = await Promise.all([askGemini("test-key")(prompt), vi.runAllTimersAsync()]);
    expect(result).toBe(text);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["stays busy", [refuse(503), refuse(503)]],
    ["rejects the key", [refuse(400)]],
    ["is cut off", [answer("incomplete", '{"headline":')]],
    ["can't be reached", [offline]],
  ])("throws a ModelError when it %s", async (_reason, answers) => {
    vi.useFakeTimers();
    fakeNetwork(...answers);
    const result = expect(askGemini("test-key")(prompt)).rejects.toThrow(ModelError);
    await vi.runAllTimersAsync();
    await result;
  });
});

describe("choosing a writer", () => {
  it("uses the templates when no key is set", () => {
    expect(getTextGenerator()).toBe(templateGenerator);
  });

  it("uses Gemini when its key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubGlobal("fetch", async () =>
      Response.json({ status: "completed", steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(good) }] }] }),
    );
    const { writtenBy } = await getTextGenerator().generate({ target: googleAd, brief: exampleBrief(), variation: 0 });
    expect(writtenBy).toBe("llm");
  });
});
