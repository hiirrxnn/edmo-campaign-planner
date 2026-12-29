/**
 * Connected University and everything the planner is allowed to say about it.
 * All of it is fictional. Generators may only state facts found in this file.
 */

export const UNIVERSITY = {
  name: "Connected University",
  site: "connected.example.edu",
  postalAddress: "100 College Way, Fairview, NY 10500",
  timeZone: "America/New_York",
  timeZoneLabel: "ET",
} as const;

export const EVENT_TYPE_IDS = ["webinar", "info_session", "open_house", "campus_tour", "workshop"] as const;
export type EventTypeId = (typeof EVENT_TYPE_IDS)[number];

export interface EventType {
  label: string;
  /** Used mid-sentence: "a free webinar". */
  noun: string;
  online: boolean;
  callToAction: string;
  defaultTitle: (programName: string) => string;
}

export const EVENT_TYPES: Record<EventTypeId, EventType> = {
  webinar: {
    label: "Webinar",
    noun: "webinar",
    online: true,
    callToAction: "Save my seat",
    defaultTitle: (program) => `Inside the ${program}`,
  },
  info_session: {
    label: "Info session",
    noun: "info session",
    online: true,
    callToAction: "Save my seat",
    defaultTitle: (program) => `${program} Info Session`,
  },
  open_house: {
    label: "Open house",
    noun: "open house",
    online: false,
    callToAction: "Plan my visit",
    defaultTitle: (program) => `${program} Open House`,
  },
  campus_tour: {
    label: "Campus tour",
    noun: "campus tour",
    online: false,
    callToAction: "Book my tour",
    defaultTitle: (program) => `Campus Tour: ${program}`,
  },
  workshop: {
    label: "Application workshop",
    noun: "application workshop",
    online: true,
    callToAction: "Save my seat",
    defaultTitle: (program) => `${program} Application Workshop`,
  },
};

export const AUDIENCE_IDS = [
  "working_professionals",
  "career_changers",
  "recent_graduates",
  "high_school_students",
  "parents_families",
  "transfer_students",
] as const;
export type AudienceId = (typeof AUDIENCE_IDS)[number];

export interface Audience {
  label: string;
  /** Used mid-sentence: "open to working professionals". */
  plural: string;
  /** An opening line that speaks to them. */
  hook: string;
}

export const AUDIENCES: Record<AudienceId, Audience> = {
  working_professionals: {
    label: "Working professionals",
    plural: "working professionals",
    hook: "Working full time and weighing a degree?",
  },
  career_changers: {
    label: "Career changers",
    plural: "career changers",
    hook: "Thinking about a new direction?",
  },
  recent_graduates: {
    label: "Recent graduates",
    plural: "recent graduates",
    hook: "Finished your degree and planning what's next?",
  },
  high_school_students: {
    label: "High school juniors and seniors",
    plural: "high school juniors and seniors",
    hook: "Starting your college search?",
  },
  parents_families: {
    label: "Parents and families",
    plural: "parents and families",
    hook: "Helping your student choose a college?",
  },
  transfer_students: {
    label: "Transfer students",
    plural: "transfer students",
    hook: "Ready to finish your degree somewhere new?",
  },
};

export const PROGRAM_IDS = [
  "online-mba",
  "ms-data-science",
  "med-leadership",
  "rn-to-bsn",
  "bs-nursing",
  "bs-computer-science",
] as const;
export type ProgramId = (typeof PROGRAM_IDS)[number];

export interface Program {
  name: string;
  /** Short enough to sit inside a 30-character headline. */
  shortName: string;
  /** Approved one-line description of how the program runs. */
  format: string;
  /** Approved talking points, used mid-sentence. */
  topics: [string, string, string];
  /** What people type into Google. */
  searches: [string, string, string];
  /** The field people work or study in, for social targeting. */
  field: string;
  usualAudience: AudienceId;
}

export const PROGRAMS: Record<ProgramId, Program> = {
  "online-mba": {
    name: "Online MBA",
    shortName: "Online MBA",
    format: "24 months, part time, live evening classes",
    topics: [
      "how the schedule fits around a full-time job",
      "the analytics, healthcare and finance concentrations",
      "tuition, aid and employer sponsorship",
    ],
    searches: ["online mba", "part time mba", "mba for working professionals"],
    field: "business and management",
    usualAudience: "working_professionals",
  },
  "ms-data-science": {
    name: "MS in Data Science",
    shortName: "MS Data Science",
    format: "16 months, on campus or online",
    topics: [
      "what you need to know before you apply",
      "the capstone project and how it runs",
      "tuition, assistantships and aid",
    ],
    searches: ["data science masters", "ms data science online", "data science degree"],
    field: "analytics and engineering",
    usualAudience: "recent_graduates",
  },
  "med-leadership": {
    name: "MEd in Educational Leadership",
    shortName: "MEd Leadership",
    format: "20 months, built around the school year",
    topics: [
      "how classes fit around a teaching schedule",
      "the principal licensure pathway",
      "tuition and district partnerships",
    ],
    searches: ["educational leadership masters", "principal certification program", "med online"],
    field: "K-12 education",
    usualAudience: "working_professionals",
  },
  "rn-to-bsn": {
    name: "Online RN to BSN",
    shortName: "RN to BSN",
    format: "12 months, fully online",
    topics: [
      "how coursework fits around hospital shifts",
      "transferring your nursing credits",
      "tuition and employer support",
    ],
    searches: ["rn to bsn online", "bsn for working nurses", "rn to bsn 12 months"],
    field: "nursing",
    usualAudience: "working_professionals",
  },
  "bs-nursing": {
    name: "BS in Nursing",
    shortName: "BS in Nursing",
    format: "4 years, with clinicals from the second year",
    topics: [
      "what first-year students study",
      "clinical placements and the simulation lab",
      "scholarships and financial aid",
    ],
    searches: ["nursing schools near me", "bs nursing programs", "nursing degree new york"],
    field: "health and nursing",
    usualAudience: "high_school_students",
  },
  "bs-computer-science": {
    name: "BS in Computer Science",
    shortName: "BS Computer Science",
    format: "4 years, with a senior project",
    topics: [
      "first-year courses and choosing a focus",
      "labs, clubs and student projects",
      "scholarships and financial aid",
    ],
    searches: ["computer science colleges", "bs computer science", "best colleges for programming"],
    field: "technology",
    usualAudience: "high_school_students",
  },
};
