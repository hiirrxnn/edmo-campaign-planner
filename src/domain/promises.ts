import { RULES, type PromiseKind } from "./promise-rules";

/**
 * Finds wording that promises admission or an outcome (a job, a raise, a scholarship).
 *
 * US rules treat misleading claims about admissions and graduate employment as
 * misrepresentation (34 CFR 668.71-74), so this copy must never go live.
 *
 * Rules can't understand a sentence, so an unusual wording can still get through.
 * That is one reason a person approves every draft.
 */

export interface PromiseFinding {
  kind: PromiseKind;
  /** The words that triggered the rule, so the writer can find them. */
  excerpt: string;
}

/** One sentence at a time, without the symbols that could hide a promise. */
function sentences(text: string): string[] {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .split(/[!?;|\n\u2022]+|\.(?=\s|$)/)
    .map((sentence) =>
      sentence
        .replace(/\s+[\u2013\u2014-]+\s+|\u2014/g, ", ") // "Admission – guaranteed"
        .replace(/[^\p{L}\p{N}\s',:$%.-]/gu, "") // "Guaranteed* admission"
        .replace(/\s+/g, " ")
        .trim(),
    );
}

/** At most one finding of each kind per sentence, which is enough to fix it. */
export function findPromises(text: string): PromiseFinding[] {
  const findings: PromiseFinding[] = [];
  for (const sentence of sentences(text)) {
    const found = new Set<PromiseKind>();
    for (const { kind, pattern, excuses } of RULES) {
      if (found.has(kind)) continue;
      for (const { 0: excerpt, index } of sentence.matchAll(pattern)) {
        if (excuses.some((excuse) => excuse(sentence.slice(0, index), excerpt))) continue;
        findings.push({ kind, excerpt });
        found.add(kind);
        break;
      }
    }
  }
  return findings;
}
