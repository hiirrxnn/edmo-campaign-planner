import { z } from "zod";
import { CHANNELS, type ChannelId, type CopyField } from "./channels";

/** Which asset we are talking about: one ad per channel, one landing page, one form. */
export type AssetTarget =
  | { kind: "ad"; channel: ChannelId }
  | { kind: "landing_page"; channel: null }
  | { kind: "form"; channel: null };

export type AssetKind = AssetTarget["kind"];

/** Text by field key. The keys and limits come from copyFields(). */
export type CopyContent = Record<string, string>;

export const FORM_FIELD_TYPES = ["text", "email", "select", "email_consent"] as const;
export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export interface FormField {
  type: FormFieldType;
  label: string;
  required: boolean;
  /** Choices for a "select" field, empty for the others. */
  options: string[];
}

export interface FormContent {
  heading: string;
  fields: FormField[];
  submitLabel: string;
}

/** The two fields every form needs. The editor offers them again when someone removes them. */
export const EMAIL_FIELD: FormField = { type: "email", label: "Email address", required: true, options: [] };

export const consentField = (programName: string): FormField => ({
  type: "email_consent",
  label: `Email me about this event and the ${programName}. I can unsubscribe at any time.`,
  // Optional for the visitor: nobody should have to accept marketing email to attend.
  required: false,
  options: [],
});

/** An asset together with its content, typed so that only forms carry form fields. */
export type AssetDraft =
  | { kind: "ad"; channel: ChannelId; content: CopyContent }
  | { kind: "landing_page"; channel: null; content: CopyContent }
  | { kind: "form"; channel: null; content: FormContent };

export type AssetContent = AssetDraft["content"];

const LANDING_PAGE_FIELDS: CopyField[] = [
  { key: "headline", label: "Headline", limit: 90 },
  { key: "subheadline", label: "Subheadline", limit: 120 },
  { key: "body", label: "Body", limit: 600, multiline: true },
  { key: "takeaway1", label: "Takeaway 1", limit: 90 },
  { key: "takeaway2", label: "Takeaway 2", limit: 90 },
  { key: "takeaway3", label: "Takeaway 3", limit: 90 },
  { key: "cta", label: "Button", limit: 25 },
  { key: "disclaimer", label: "Disclaimer", limit: 200, multiline: true },
];

export const FORM_TEXT_LIMIT = 200;

export function copyFields(target: Exclude<AssetTarget, { kind: "form" }>): CopyField[] {
  return target.kind === "ad" ? CHANNELS[target.channel].fields : LANDING_PAGE_FIELDS;
}

/** What to call an asset in a sentence: "Google Search ad", "landing page". */
export function assetName(target: AssetTarget): string {
  if (target.kind === "ad") return CHANNELS[target.channel].assetName;
  return target.kind === "landing_page" ? "landing page" : "registration form";
}

// No length limit here: a draft may be saved while it is too long. Approval is what gets blocked.
const text = () => z.string().trim();

const formSchema = z.strictObject({
  heading: text().describe("Form heading"),
  fields: z
    .array(
      z.strictObject({
        type: z.enum(FORM_FIELD_TYPES),
        label: text().describe("Question or label shown next to the field"),
        required: z.boolean(),
        options: z.array(text()).max(12).describe('Choices for a "select" field, otherwise an empty list'),
      }),
    )
    .max(20),
  submitLabel: text().describe("Submit button label"),
});

function copySchema(fields: CopyField[]) {
  return z.strictObject(
    Object.fromEntries(
      fields.map(({ key, label, limit }) => [key, text().describe(`${label}, at most ${limit} characters`)]),
    ),
  );
}

/**
 * The one definition of what an asset's content looks like. It validates edits
 * from the API, and its descriptions double as the output format we ask an LLM for.
 */
export function contentSchema(target: AssetTarget): z.ZodType<AssetContent> {
  return target.kind === "form" ? formSchema : copySchema(copyFields(target));
}

/** Validates content and ties it to its target. Everything that is saved goes through here. */
export function toDraft(target: AssetTarget, content: unknown): AssetDraft {
  return { ...target, content: contentSchema(target).parse(content) } as AssetDraft;
}
