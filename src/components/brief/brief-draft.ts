import type { Brief } from "@/domain/brief";
import { EVENT_TYPES, PROGRAMS, type AudienceId, type EventTypeId, type ProgramId } from "@/domain/university";

/** A brief while it is being typed: anything may still be empty, and numbers are text. */
export interface BriefDraft {
  eventType: EventTypeId | "";
  programId: ProgramId | "";
  title: string;
  date: string;
  time: string;
  audience: AudienceId | "";
  registrationGoal: string;
  paidBudget: string;
}

export const EMPTY_BRIEF: BriefDraft = {
  eventType: "",
  programId: "",
  title: "",
  date: "",
  time: "18:00",
  audience: "",
  registrationGoal: "",
  paidBudget: "",
};

export const exampleBrief = (date: string): BriefDraft => ({
  eventType: "webinar",
  programId: "online-mba",
  title: EVENT_TYPES.webinar.defaultTitle(PROGRAMS["online-mba"].name),
  date,
  time: "18:00",
  audience: "working_professionals",
  registrationGoal: "100",
  paidBudget: "4000",
});

export const draftFrom = (brief: Brief): BriefDraft => ({
  ...brief,
  registrationGoal: String(brief.registrationGoal),
  paidBudget: String(brief.paidBudget),
});

/** What to validate and send. An empty number becomes null, which the brief's rules reject. */
export const toBriefInput = (draft: BriefDraft) => ({
  ...draft,
  registrationGoal: draft.registrationGoal ? Number(draft.registrationGoal) : null,
  paidBudget: draft.paidBudget ? Number(draft.paidBudget) : null,
});

const suggestedTitle = ({ eventType, programId }: BriefDraft) =>
  eventType && programId ? EVENT_TYPES[eventType].defaultTitle(PROGRAMS[programId].name) : "";

const suggestedAudience = ({ programId }: BriefDraft) => (programId ? PROGRAMS[programId].usualAudience : "");

/** Applies a change. The suggested title and audience keep up until the user chooses their own. */
export function changeDraft(current: BriefDraft, change: Partial<BriefDraft>): BriefDraft {
  const next = { ...current, ...change };
  if (change.title === undefined && current.title === suggestedTitle(current)) next.title = suggestedTitle(next);
  if (change.audience === undefined && current.audience === suggestedAudience(current)) {
    next.audience = suggestedAudience(next);
  }
  return next;
}
