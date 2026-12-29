import { z } from "zod";
import { campusInstant, formatFullDate, formatTime } from "./dates";
import { formatCount, formatMoney } from "./money";
import { AUDIENCE_IDS, AUDIENCES, EVENT_TYPE_IDS, EVENT_TYPES, PROGRAM_IDS, PROGRAMS } from "./university";

/** Below this, splitting the money over at least four channels stops making sense. */
export const MIN_PAID_BUDGET = 250;
export const MAX_PAID_BUDGET = 250_000;
export const MAX_REGISTRATION_GOAL = 10_000;

export const briefSchema = z.object({
  eventType: z.enum(EVENT_TYPE_IDS, "Choose an event type."),
  programId: z.enum(PROGRAM_IDS, "Choose a program."),
  title: z
    .string("Give the event a title.")
    .trim()
    .min(5, "Give the event a title of at least 5 characters.")
    .max(90, "Keep the title to 90 characters."),
  date: z.iso.date("Choose a date."),
  time: z.string("Choose a start time.").regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a start time."),
  audience: z.enum(AUDIENCE_IDS, "Choose an audience."),
  registrationGoal: z
    .int("Enter a whole number of registrations.")
    .min(1, "Set a goal of at least 1 registration.")
    .max(MAX_REGISTRATION_GOAL, `Keep the goal to ${MAX_REGISTRATION_GOAL.toLocaleString("en-US")} or fewer.`),
  paidBudget: z
    .int("Enter the budget in whole dollars.")
    .min(MIN_PAID_BUDGET, `Enter a budget of at least $${MIN_PAID_BUDGET}.`)
    .max(MAX_PAID_BUDGET, `Keep the budget to $${MAX_PAID_BUDGET.toLocaleString("en-US")} or less.`),
});

export type Brief = z.infer<typeof briefSchema>;

/** The brief in words, for confirmation cards and the audit log. */
export const describeBrief = (brief: Brief) => [
  { label: "Title", value: brief.title },
  { label: "Event", value: EVENT_TYPES[brief.eventType].label },
  { label: "Program", value: PROGRAMS[brief.programId].name },
  { label: "Date", value: formatFullDate(brief.date) },
  { label: "Time", value: formatTime(brief.time) },
  { label: "Audience", value: AUDIENCES[brief.audience].label },
  { label: "Goal", value: formatCount(brief.registrationGoal, "registration") },
  { label: "Budget", value: formatMoney(brief.paidBudget) },
];

/** What an edit changed, in words. */
export const describeBriefChanges = (before: Brief, after: Brief) =>
  describeBrief(before).flatMap(({ label, value: from }, row) => {
    const to = describeBrief(after)[row]!.value;
    return from === to ? [] : [{ label, from, to }];
  });

export const eventHasStarted = (event: Pick<Brief, "date" | "time">, now: Date) =>
  campusInstant(event.date, event.time) <= now;

/** Validates a submitted brief. Throws a ZodError whose paths match the form's field names. */
export function parseBrief(input: unknown, now: Date): Brief {
  return briefSchema
    .refine((brief) => !eventHasStarted(brief, now), {
      path: ["date"],
      message: "Choose a date and time in the future.",
    })
    .parse(input);
}
