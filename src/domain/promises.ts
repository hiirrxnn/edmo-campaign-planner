/**
 * Finds wording that promises admission or an outcome (a job, a salary, a scholarship).
 *
 * US rules treat misleading claims about admissions and graduate employment as
 * misrepresentation (34 CFR 668.71-74), so this copy must never go live.
 *
 * A plain keyword search is not good enough: "Attending does not guarantee
 * admission" is a disclaimer we want, and "Save your seat" is about the event.
 * So each rule describes a promise as a phrase, and a match is ignored when the
 * words just before it negate it.
 */

export type PromiseKind = "admission" | "outcome";

export interface PromiseFinding {
  kind: PromiseKind;
  /** The words that triggered the rule, so the writer can find them. */
  excerpt: string;
}

const CERTAIN =
  "(?:guarantee(?:d|s|ing)?|promis(?:e|es|ed|ing)|assur(?:e|es|ed|ing)|ensur(?:e|es|ed|ing)|automatic(?:ally)?|instant|100\\s?(?:%|percent))";

const ADMISSION = "(?:admissions?|admittance|acceptance|entry|enrollment)";

const OUTCOME =
  "(?:jobs?|careers?|employment|placements?|salary|salaries|incomes?|raises?|promotions?|offers?|scholarships?|funding|visas?|degrees?|graduation|success|results)";

/** Up to `max` words between two parts of a phrase. Punctuation breaks the phrase. */
const words = (max: number) => `(?:[\\s-]+[\\w'$%]+){0,${max}}?[\\s-]+`;

/** "Admission" in "admissions office" or "career" in "career advice" is not the thing being promised. */
const NOT_A_TOPIC =
  "(?![\\s-]+(?:applications?|requirements?|deadlines?|materials|team|office|staff|counsel\\w*|advis\\w*|process|questions?|criteria|decisions?|advice|tips|guides?|guidance|checklist|info\\w*|details|overview|services|fairs?|paths?|goals?|options?|coach\\w*|support|search|market|outlook|planning|chang\\w*|panel|stories|(?:to|into|for|at)\\s+(?:the|this|our|a)\\s+(?:\\w+\\s+)?(?:webinar|event|session|workshop|tour|house|room)))\\b";

const rule = (kind: PromiseKind, source: string) => ({ kind, pattern: new RegExp(`\\b${source}`, "gi") });

const RULES = [
  // "guaranteed admission", "we promise your acceptance"
  rule("admission", `${CERTAIN}${words(3)}${ADMISSION}\\b${NOT_A_TOPIC}`),
  // "admission is guaranteed"
  rule("admission", `${ADMISSION}(?:\\s+(?:is|are|now|almost|virtually)){0,3}\\s+(?:guaranteed|assured|automatic|certain)\\b`),
  // "you'll be accepted", "you will get in"
  rule("admission", `you(?:'ll|\\s+will)\\s+(?:\\w+\\s+){0,2}(?:be|get)\\s+(?:admitted|accepted)\\b${NOT_A_TOPIC}`),
  rule("admission", `you(?:'ll|\\s+will)\\s+(?:\\w+\\s+)?get\\s+in\\b(?!\\s+(?:touch|contact|line|front|on|early|depth))`),
  rule("admission", `${CERTAIN}\\s+to\\s+(?:be|get)\\s+(?:admitted|accepted|in)\\b`),
  // "everyone who applies gets in"
  rule(
    "admission",
    `(?:everyone|everybody|anyone|all\\s+applicants|every\\s+applicant)(?:\\s+\\w+){0,3}\\s+(?:is|are|gets?|will\\s+be|will\\s+get)\\s+(?:admitted|accepted|in)\\b`,
  ),
  // "get accepted on the spot"
  rule("admission", `get\\s+(?:admitted|accepted)\\s+(?:today|now|instantly|immediately|automatically|on\\s+the\\s+spot)\\b`),
  // "secure your place in the program"
  rule(
    "admission",
    `(?:secure|lock\\s+in|claim|reserve|save)\\s+your\\s+(?:admission|acceptance|(?:place|spot|seat)\\s+in\\s+(?:the|our)\\s+(?:\\w+\\s+){0,3}(?:program|class|cohort|degree|major))\\b`,
  ),

  // "guaranteed job placement", "ensures your success"
  rule("outcome", `${CERTAIN}${words(3)}${OUTCOME}\\b${NOT_A_TOPIC}`),
  // "job placement guaranteed"
  rule("outcome", `${OUTCOME}(?:\\s+(?:is|are|now|almost|virtually)){0,3}\\s+(?:guaranteed|assured|promised)\\b`),
  // "you'll land a better job"
  rule(
    "outcome",
    `you(?:'ll|\\s+will|\\s+can\\s+expect\\s+to)\\s+(?:\\w+\\s+){0,2}(?:get|land|earn|receive|secure|win|find|have|make|start)\\s+(?:(?:a|an|the|your|that|more|new|better|higher|bigger|dream|great|top)\\s+){0,4}(?:jobs?|careers?|promotions?|raises?|salary|salaries|offers?|scholarships?|money)\\b${NOT_A_TOPIC}`,
  ),
  rule("outcome", `you(?:'ll|\\s+will)\\s+(?:\\w+\\s+){0,2}(?:be|get)\\s+(?:hired|promoted|employed)\\b`),
  // "land your dream job"
  rule("outcome", `(?:land|get|secure|win|score)\\s+(?:a|an|the|your|that)\\s+(?:\\w+\\s+)?(?:job|promotion|raise)\\b${NOT_A_TOPIC}`),
  rule("outcome", `(?:land|get|secure|find|start)\\s+your\\s+dream\\s+(?:job|role|career)\\b`),
  // "double your salary", "earn $120,000"
  rule(
    "outcome",
    `(?:double|triple|boost|increase|raise|grow|maximi[sz]e)\\s+your\\s+(?:\\w+\\s+)?(?:salary|income|pay|earnings?|earning\\s+(?:power|potential))\\b`,
  ),
  rule("outcome", `(?:earn|make)\\s+(?:(?:up\\s+to|over|more\\s+than|around)\\s+)?(?:\\$\\s?\\d[\\d,]*|(?:a\\s+)?six[\\s-]figures?)`),
  // "98% of graduates are employed": an outcome rate needs evidence this tool can't check.
  rule(
    "outcome",
    `\\d{2,3}\\s?(?:%|percent)(?:\\s+(?:of|our|the|all|graduates?|students?|alumni|grads|nurses|are|were|get|job|career)){0,6}\\s+(?:employed|employment|hired|placement|placed|promoted|acceptance|accepted|admitted)\\b`,
  ),
];

/** The words before a promise that turn it into a disclaimer: "does not", "is no", "we can't". */
const NEGATED_BEFORE =
  /(?:(?:\b(?:not|never|cannot|nor|neither|without)|n't)(?:,[^,]{1,40},)?(?:\s+[\w-]+){0,3}|\bno(?:\s+\w+)?)\s*$/i;
const NEGATED_INSIDE = /\b(?:no|not|never|neither)\b/i;

/** "Not only guaranteed admission" and "Don't miss guaranteed admission" still promise it. */
const FALSE_NEGATION = /\bnot\s+(?:only|just)\b|\b(?:don't|do\s+not)\s+(?:miss|wait|forget|delay)\b/gi;

function isNegated(before: string, match: string): boolean {
  return NEGATED_BEFORE.test(before.replace(FALSE_NEGATION, "")) || NEGATED_INSIDE.test(match);
}

function sentences(text: string): string[] {
  return text.replace(/[\u2018\u2019]/g, "'").split(/[.!?;|\n\u2022]+|\s[\u2013\u2014-]\s/);
}

/** At most one finding of each kind per sentence, which is enough to fix it. */
export function findPromises(text: string): PromiseFinding[] {
  const findings: PromiseFinding[] = [];
  for (const sentence of sentences(text)) {
    const found = new Set<PromiseKind>();
    for (const { kind, pattern } of RULES) {
      if (found.has(kind)) continue;
      for (const match of sentence.matchAll(pattern)) {
        if (isNegated(sentence.slice(0, match.index), match[0])) continue;
        findings.push({ kind, excerpt: match[0].trim() });
        found.add(kind);
        break;
      }
    }
  }
  return findings;
}
