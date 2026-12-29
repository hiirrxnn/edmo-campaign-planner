import { describe, expect, it } from "vitest";
import { consentField, EMAIL_FIELD, type AssetDraft, type FormContent } from "@/domain/assets";
import { CHANNEL_IDS, CHANNELS } from "@/domain/channels";
import { checkAsset, countCharacters } from "@/domain/checks";

const googleAd = (changes: Record<string, string> = {}): AssetDraft => ({
  kind: "ad",
  channel: "google_search",
  content: {
    headline1: "Online MBA Webinar",
    headline2: "Thu, Jan 14 at 6 PM ET",
    headline3: "Free. Register Today",
    description1: "See how the program works.",
    description2: "Bring your questions.",
    ...changes,
  },
});

const form = (changes: Partial<FormContent> = {}): AssetDraft => ({
  kind: "form",
  channel: null,
  content: {
    heading: "Register for the webinar",
    fields: [EMAIL_FIELD, consentField("Online MBA")],
    submitLabel: "Save my seat",
    ...changes,
  },
});

describe("length limits", () => {
  it.each([
    ["headline1", 30],
    ["description1", 90],
  ])("let a Google %s through at exactly %i characters and block one more", (field, limit) => {
    expect(checkAsset(googleAd({ [field]: "x".repeat(limit) }))).toEqual([]);
    expect(checkAsset(googleAd({ [field]: "x".repeat(limit + 1) }))).toMatchObject([{ rule: "limit", field }]);
  });

  it("apply to every field of every channel", () => {
    for (const channel of CHANNEL_IDS) {
      const { fields } = CHANNELS[channel];
      const content = (extra: number) =>
        Object.fromEntries(fields.map(({ key, limit }) => [key, "x".repeat(limit + extra)]));
      expect(checkAsset({ kind: "ad", channel, content: content(0) })).toEqual([]);
      expect(checkAsset({ kind: "ad", channel, content: content(1) }).map((issue) => issue.field)).toEqual(
        fields.map(({ key }) => key),
      );
    }
  });

  it("count characters the way a reader does", () => {
    expect(countCharacters("  Join us 🎓 ")).toBe(9);
  });
});

describe("empty text", () => {
  it("is not ready for approval, even if it is only spaces", () => {
    expect(checkAsset(googleAd({ headline2: "   " }))).toEqual([
      { rule: "required", field: "headline2", message: "Headline 2 is empty." },
    ]);
  });
});

describe("the registration form", () => {
  it("passes with an email field and a consent field", () => {
    expect(checkAsset(form())).toEqual([]);
  });

  it("needs an email consent field", () => {
    expect(checkAsset(form({ fields: [EMAIL_FIELD] }))).toMatchObject([{ rule: "consent", field: "fields" }]);
  });

  it("needs a consent label that mentions email", () => {
    const vague = { ...consentField("Online MBA"), label: "I agree to the terms" };
    expect(checkAsset(form({ fields: [EMAIL_FIELD, vague] }))).toMatchObject([
      { rule: "consent", field: "fields.1.label" },
    ]);
  });

  it("needs an email address to go with the consent", () => {
    expect(checkAsset(form({ fields: [consentField("Online MBA")] }))).toMatchObject([{ rule: "required", field: "fields" }]);
  });

  it("can't hide a promise in a list of choices", () => {
    const choices = { type: "select", label: "Your goal", required: false } as const;
    const fields = [EMAIL_FIELD, consentField("Online MBA"), { ...choices, options: ["Just curious", "Guaranteed admission"] }];
    expect(checkAsset(form({ fields }))).toMatchObject([{ rule: "promise", field: "fields.2.options" }]);
    expect(checkAsset(form({ fields: [...fields.slice(0, 2), { ...choices, options: ["Only one"] }] }))).toMatchObject([
      { rule: "required", field: "fields.2.options" },
    ]);
  });
});
