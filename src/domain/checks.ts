import { copyFields, FORM_TEXT_LIMIT, type AssetDraft, type FormContent } from "./assets";
import { CHANNELS } from "./channels";
import { findPromises } from "./promises";

/**
 * The checks that decide whether an asset may be approved. The server runs them
 * on every approval and again at launch. The editor runs the same functions as
 * you type, so the two can never disagree.
 */

export type CheckRule = "required" | "limit" | "promise" | "consent";

export interface CheckIssue {
  rule: CheckRule;
  /** Key of the field to fix, for example "headline1", "fields.2.label" or "fields.3.options". */
  field: string;
  message: string;
}

interface TextEntry {
  field: string;
  label: string;
  text: string;
  limit: number;
  limitOwner: string;
}

/** Counts what a reader sees as characters, so an emoji is 1 and not 2. */
export const countCharacters = (text: string) => [...text.trim()].length;

/** Every piece of text in an asset, whatever its kind, in one flat list. */
function textEntries(asset: AssetDraft): TextEntry[] {
  if (asset.kind === "form") {
    const { heading, fields, submitLabel } = asset.content;
    const entry = (field: string, label: string, text: string): TextEntry => ({
      field,
      label,
      text,
      limit: FORM_TEXT_LIMIT,
      limitOwner: "form",
    });
    return [
      entry("heading", "The form heading", heading),
      ...fields.flatMap((field, i) => [
        entry(`fields.${i}.label`, `The label of field ${i + 1}`, field.label),
        ...field.options.map((option, j) => entry(`fields.${i}.options`, `Choice ${j + 1} of field ${i + 1}`, option)),
      ]),
      entry("submitLabel", "The submit button", submitLabel),
    ];
  }
  const limitOwner = asset.kind === "ad" ? CHANNELS[asset.channel].name : "landing page";
  return copyFields(asset).map(({ key, label, limit }) => ({
    field: key,
    label,
    text: asset.content[key] ?? "",
    limit,
    limitOwner,
  }));
}

function checkText({ field, label, text, limit, limitOwner }: TextEntry): CheckIssue[] {
  const length = countCharacters(text);
  if (length === 0) return [{ rule: "required", field, message: `${label} is empty.` }];

  const issues: CheckIssue[] = [];
  if (length > limit) {
    issues.push({
      rule: "limit",
      field,
      message: `${label} is ${length} characters. The ${limitOwner} limit is ${limit}, so cut ${length - limit}.`,
    });
  }
  for (const { kind, excerpt } of findPromises(text)) {
    issues.push({
      rule: "promise",
      field,
      message:
        kind === "admission"
          ? `“${excerpt}” promises admission. Describe the event instead.`
          : `“${excerpt}” promises an outcome, such as a job, salary or scholarship. Describe the event instead.`,
    });
  }
  return issues;
}

function checkConsent(form: FormContent): CheckIssue[] {
  const consent = form.fields.findIndex((field) => field.type === "email_consent");
  if (consent === -1) {
    return [{ rule: "consent", field: "fields", message: "The form has no email consent field. Add one." }];
  }
  if (!/\be-?mail/i.test(form.fields[consent]!.label)) {
    return [
      {
        rule: "consent",
        field: `fields.${consent}.label`,
        message: "The consent field must say that people are agreeing to email.",
      },
    ];
  }
  return [];
}

function checkEmailField(form: FormContent): CheckIssue[] {
  if (form.fields.some((field) => field.type === "email")) return [];
  return [{ rule: "required", field: "fields", message: "The form doesn't ask for an email address. Add that field." }];
}

function checkChoices(form: FormContent): CheckIssue[] {
  return form.fields.flatMap((field, i): CheckIssue[] => {
    if (field.type !== "select" || field.options.length >= 2) return [];
    return [{ rule: "required", field: `fields.${i}.options`, message: "A list needs at least two choices." }];
  });
}

/** Everything that must be fixed before this asset can be approved. Empty means it passes. */
export function checkAsset(asset: AssetDraft): CheckIssue[] {
  const issues = textEntries(asset).flatMap(checkText);
  if (asset.kind === "form") {
    issues.push(...checkEmailField(asset.content), ...checkConsent(asset.content), ...checkChoices(asset.content));
  }
  return issues;
}
