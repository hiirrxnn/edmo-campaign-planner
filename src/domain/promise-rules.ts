import { UNIVERSITY } from "./university";

/**
 * The ways of promising admission or an outcome (a job, a raise, a scholarship)
 * that `findPromises()` looks for.
 *
 * Searching for single words is not good enough: "Attending does not guarantee
 * admission" is a disclaimer we want, and "Get help with your job search" promises
 * no job. So each rule describes one way of making a promise, and names what excuses it.
 */

export type PromiseKind = "admission" | "outcome";

// Building blocks. A space in them stands for any gap between two words.

const anyOf = (...phrases: string[]) => `(${phrases.join("|")})`;
const anyWord = (words: string) => anyOf(...words.trim().split(/\s+/));

/** These start a new thought, so a promise doesn't reach past them: "guaranteed seats and career advice". */
const NEW_THOUGHT = `
  about across after and around as at before between but by during for from how if in into like on or over that
  through until what when where whether which while who why with within without`;

/** Up to `max` words in between. */
const upTo = (max: number, stops = "") =>
  String.raw`( (?!${anyWord(`${NEW_THOUGHT} ${stops}`)}\b)[\w'$%]+){0,${max}}?`;

/** "Admitted to the webinar" and "a place in the MBA info session" are about the event. */
const EVENT =
  String.raw`( (for|into|to) (a|our|the|this)( (?!(at|during|in)\b)\w+){0,3}| in( \w+){1,3})?` +
  String.raw` (event|info|open house|room|session|tour|visit|webinar|workshop)\b`;

/** The end, a comma, or a small word, as in "a job after graduation". */
const PHRASE_ENDS = anyOf(
  "$",
  "[,:]",
  String.raw` ${anyWord(String.raw`
    a after all an and any as at because before but by during even every fast for from guaranteed? if in into is just
    no now of offers? on once or our pathways? paying programs? rates? regardless right so soon than that the through
    to today tomorrow until upon waiting we when where while will with within without worth you your \d\w* \w+ly`)}\b`,
  " who (appl|attend|join|regist)",
);
/** In "job search" and "admissions office" another noun follows. Those are topics, and nobody promises them. */
const NOT_A_TOPIC = `(?=${PHRASE_ENDS})(?!${EVENT})`;

/** After a sure word, these turn to something the university can stand behind: "100% online", "keep your job". */
const SAFE = "compare keep online remotely";

/** Words that leave no doubt about what comes next. */
const SURE = anyOf(
  // "we guarantee every one of our graduates a job"
  `(assur(e|es|ed|ing)|guarantee(d|s|ing)?|promis(e|es|ed))${upTo(6, SAFE)}`,
  // "automatic admission", "100% of applicants are accepted"
  `(automatic(ally)?|confirmed|definitely|ensur(e|es|ed|ing)|instant(ly)?|risk free)${upTo(3, SAFE)}`,
  String.raw`100\s?(%|percent)${upTo(3, SAFE)}`,
  // "a sure path to a job", "you're sure to get in"
  `sure (fire|path|shot|way)${upTo(3)}`,
  String.raw`(bound|certain|sure) to(?= (be|find|get|land|succeed|win)\b)${upTo(3)}`,
);

/** The same, said afterwards. The link is a verb or a comma: "admission to the MBA is", "a job after graduation,". */
const LINK =
  `( (after|at|for|in|into|to|with)${upTo(4)}){0,2}` +
  String.raw`(( (almost|already|are|be|fully|is|now|virtually|will|100\s?%)){1,3}|[,:])`;
const IS_SURE = anyOf(
  // "admission is guaranteed", "job guarantee", "your dream job awaits"
  `(${LINK})? (assured|automatic(ally)?|awaits?|confirmed|guaranteed?|promised|secured)`,
  // "admission is a formality", "a place in the program is yours"
  `${LINK} (a formality|a sure thing|certain|waiting|yours)`,
);

const YOU_WILL = "you('ll| will|'re going to| are going to)";
const EVERYONE = anyOf(
  "anyone|everybody|everyone",
  String.raw`(all|any|each|every)( (?!eligible|qualified)\w+){0,2}` +
    " (applicant|application|attendee|graduate|guest|participant|student)s?",
);
/** "Everyone who attends the webinar", but not "everyone who is admitted", which only names some people. */
const WHO_ATTENDS = String.raw`( (?!(and|before|but|if|once|until|when|whether|who (are|gets?|is))\b)[\w']+){0,5}`;

const GET = anyOf(
  "(claim|earn|gain|get|land|lock|receive|score|secure|unlock|win)s?( in)?",
  "(graduate|leave|step|walk)s? (away with|into|out with|with)",
  "(are|be|gets?|is) offered",
);

const PROGRAM = anyOf(
  UNIVERSITY.name,
  String.raw`(our|the) (\w+ ){0,3}(class|cohort|college|course|degree|major|program|university|BS|BSN|MBA|MEd|MS)`,
);
const PLACE = `(place|seat|spot) (at|in|on) ${PROGRAM}`;
const LETTER = "(acceptance|admissions?|offer) letter";
const ADMISSION = anyOf("acceptance|admissions?|admittance|enrollment|entry", LETTER, PLACE);
const ADMITTED = "(accepted|admitted|approved|selected)";
/** "In" as in "you get in", not as in "get in touch" or "get in early". */
const IN = String.raw`in(?=$|,| (and|even|fast|no|now|on the spot|today|when|with|without)\b)`;

const PAY = "(earning potential|earning power|earnings|income|pay|salaries|salary)";
const JOB = anyOf(
  "employment|jobs?|promotions?|raises?|roles?(?! of)|salaries|salary|scholarships?",
  "(dream|new) careers?",
  "(pay|salary) (hikes?|increases?|rises?)",
);
const OUTCOME = anyOf(
  JOB,
  "careers?|degrees?(?! programs?)|funding|future|graduate|graduation|growth|hired|incomes?|interviews?|offers?",
  "placements?|promoted|results|return on|roi|succeed|success|visas?",
  "(better|higher|more|top) pay",
);
const A_GOOD = upTo(4, "of off skills? to");

/** A figure needs evidence this tool can't check: "98%", "nine in ten", "$120,000". */
const FIGURE = anyOf(
  String.raw`\d[\d.,]*\s?(%|percent)`,
  String.raw`(\d+|two|three|four|five|six|seven|eight|nine) (in|out of) (\d+|three|four|five|ten)`,
  String.raw`\$\s?\d[\d.,]*k?|\d+k`,
);
const DOING_WELL = anyOf(
  "acceptance|accepted|admitted|earn(ings?|s)?|employed|employment|hired|incomes?|placed|placements?|promoted",
  "raises?|salaries|salary",
  "(found|got|landed) (a )?(jobs?|work)",
);
const OF_THEM = upTo(5, "below discount fee off under");

/** What just before a match shows that it denies the promise. */
const DENIED = [
  // "does not guarantee", "nobody can promise", "whether you will be accepted"
  /(?:\b(?:beware|cannot|neither|never|nobody|no one|nor|not|whether|without)|n't)(?:,[^,]{1,40},)?(?: (?!and\b|but\b)[\w'-]+){0,5} ?$/i,
  // "no guarantee of", "no school can promise", "no such thing as a guaranteed job"
  /\bno(?: such thing as an?| \w+(?: (?:can|could|should|will))?)? ?$/i,
];
/** "Not only guaranteed admission" and "Don't miss guaranteed admission" still promise it. */
const FALSE_DENIAL = /(?:\bnot|n't) (?:just|only)\b|\b(?:don't|do not) (?:delay|forget|miss|wait)\b/gi;

/** What just before a match shows that the sentence only asks about it, or leaves it open. */
const ASKED = [
  // "learn how to get hired", but not "that's why our graduates get hired"
  /\b(?<!that's |this is )(?:how|what|why)(?: (?!and\b|then\b)[\w'-]+){0,4} $/i,
  // "five tips to get promoted", "want to get hired?"
  /\b(?:about|advice|ask|hop(?:e|ing)|looking|steps|tips|try(?:ing)?|want|ways)(?: (?!and\b|then\b)[\w'-]+){0,4} $/i,
  // "we help you find a job"
  /\bhelp(?:s|ing)?(?: (?!and\b)[\w'-]+){1,4} $/i,
  // "you may get a scholarship". Lower case only, because May is also a month.
  /\b(?:could|may|might)(?: (?!and\b)[\w'-]+){0,3} $/,
  // "if you are admitted", "students who get accepted"
  /\b(?:after|before|day|if|moment|once|until|when)(?: (?:they|you))? $|\bwho $/i,
  // "Can an MBA get you promoted?"
  /^(?:are|can|did|do|does|is|will|would)(?: (?!and\b|then\b)[\w'-]+){1,5} $/i,
  // "Some students receive a scholarship", "To get admitted, you need a degree"
  /^(?:few|many|some)(?: [\w'-]+){1,3} $|^to $/i,
];

const matches = (patterns: RegExp[], text: string) => patterns.some((pattern) => pattern.test(text));

/** Decides from the words before a match, and the match itself, that it isn't a promise after all. */
type Excuse = (before: string, match: string) => boolean;

const denied: Excuse = (before, match) =>
  matches(DENIED, before.replace(FALSE_DENIAL, "")) || /\b(?:neither|never|no|not)\b|n't\b/i.test(match);
const asked: Excuse = (before) => matches(ASKED, before);

/** A rule finds any of its phrases, as whole words. */
const rule =
  (...excuses: Excuse[]) =>
  (kind: PromiseKind, ...phrases: string[]) => ({
    kind,
    pattern: new RegExp(String.raw`(?<!\w)${anyOf(...phrases).replaceAll(" ", "[ -]+")}(?!\w)`, "gi"),
    excuses,
  });

/** "Guaranteed admission" is only fine in a denial. */
const hard = rule(denied);
/** "Get hired" is also fine when the sentence only asks about it. */
const soft = rule(denied, asked);
/** "No one is turned away" is never fine: its "no" is part of the promise. */
const always = rule();

export const RULES = [
  // "guaranteed admission", "we promise you'll get in", "a guaranteed path into our program"
  hard("admission", `${SURE} (${ADMISSION}|${ADMITTED}|get ${IN}|(path|route|way) into ${PROGRAM})${NOT_A_TOPIC}`),
  // "admission is a formality", "attendees are admitted automatically"
  hard("admission", `(${ADMISSION}|${ADMITTED})${IS_SURE}`),
  // "same-day admission", "admission in 24 hours"
  hard(
    "admission",
    `(direct|fast track|on the spot|same day) (acceptance|admission)${NOT_A_TOPIC}`,
    String.raw`admission (in|within) \d+ (days?|hours?|minutes?)`,
  ),
  // "skip the admissions process", "admission without an application"
  hard(
    "admission",
    "(bypass|skip) ((our|the) )?(admissions?|application)(?! (essay|fee))",
    "admission without (an application|applying)",
  ),
  // "no one gets turned away", "zero rejections"
  always(
    "admission",
    String.raw`(no (applicant|guest|one|student)s?|nobody|never|not|\w+n't)( [\w']+){0,3}` +
      String.raw` (denied|refused|reject(ed)?|turn(ed)?( \w+)? away)`,
    "(no|zero) rejections?",
  ),
  // "you will be accepted", "you're already accepted", "your application will be approved"
  soft(
    "admission",
    `(${YOU_WILL}${upTo(2)} (be|get)|you('re| are)( already)?|your application (is|will be)) ${ADMITTED}${NOT_A_TOPIC}`,
  ),
  // "every applicant is accepted", "everyone qualifies"
  soft(
    "admission",
    `${EVERYONE}${WHO_ATTENDS} (are|be|gets?|is) ${ADMITTED}${NOT_A_TOPIC}`,
    `${EVERYONE} (qualifies|qualify)`,
  ),
  // "we accept everyone who applies"
  soft("admission", `(accepts?|admits?|says? yes to) (you|${EVERYONE})${NOT_A_TOPIC}`),
  // "get accepted on the spot", "join and be admitted"
  soft("admission", `(^be|and be|gets?) ${ADMITTED}${NOT_A_TOPIC}`),
  // "everyone who applies gets in", "get into the program"
  soft("admission", `gets? (you )?${IN}`, `gets? (you )?into ${PROGRAM}${NOT_A_TOPIC}`),
  // "secure your place in the program", "leave with an offer letter"
  soft(
    "admission",
    `(${GET}|confirm|reserve|save) ((an?|the|your) )?(acceptance|admission|${LETTER}|${PLACE})${NOT_A_TOPIC}`,
  ),
  // "attend and you're in"
  soft("admission", String.raw`(attend|come|join|show up)( [\w']+){0,6},?( and)? you('re| are) in$`),

  // "guaranteed job placement", "a degree that ensures your success"
  hard("outcome", `${SURE} ${OUTCOME}${NOT_A_TOPIC}`),
  // "success is guaranteed", "your dream job awaits"
  hard("outcome", `${OUTCOME}${IS_SURE}`),
  // "98% of graduates are employed", "graduates earn 40% more"
  hard("outcome", `${FIGURE}${OF_THEM} ${DOING_WELL}`, `${DOING_WELL}:?${OF_THEM} ${FIGURE}`),
  // "make over $100,000", "a six-figure career"
  hard(
    "outcome",
    String.raw`makes? ((around|more than|over|up to) )?\$\s?\d[\d.,]*k?`,
    "(6|7|six|seven) figures?",
  ),
  // "double your salary", "your income will grow"
  hard(
    "outcome",
    String.raw`(boost|double|grow|increase|maximi[sz]e|raise|triple)s? (our|their|your) (\w+ )?${PAY}`,
    `your ${PAY} will (double|go up|grow|increase|jump|rise|triple)`,
  ),
  // "land your dream job", "every student gets a job"
  soft("outcome", `${GET}${A_GOOD} ${JOB}${NOT_A_TOPIC}`),
  // "our graduates always find work"
  soft("outcome", `finds?${A_GOOD} (employment|jobs?|work)${NOT_A_TOPIC}`),
  // "you'll start a new career", "you will succeed"
  soft(
    "outcome",
    `${YOU_WILL}${upTo(2)} (find|get|have|make|start)${A_GOOD} (careers?|jobs?|money)${NOT_A_TOPIC}`,
    `${YOU_WILL}${upTo(2)} succeed`,
  ),
  // "job offers for every graduate"
  soft("outcome", `(jobs?|job offers?|scholarships?) for ${EVERYONE}`),
  // "get hired", "employers are waiting to hire you"
  soft("outcome", "(are|be|gets?|is) (you )?(hired|promoted)", "(hire|promote) you"),
  // "we'll place you in a top company"
  soft(
    "outcome",
    String.raw`(place (you|${EVERYONE})|(are|be|gets?) placed) (at|in|with)( [\w']+){0,3}` +
      " (company|companies|employers?|firms?|jobs?|roles?)",
  ),
  // "earn more", "a degree that pays for itself"
  soft("outcome", "(earn(ing|s)?|gets? paid) more(?! credits)", "makes? more money", "pays? for itself"),
];
