import type { Brief } from "./brief";
import { CHANNEL_IDS, CHANNELS, estimateRegistrations, type ChannelId } from "./channels";
import { daysUntil, formatDay } from "./dates";
import { AUDIENCES, EVENT_TYPES, PROGRAMS, UNIVERSITY, type AudienceId } from "./university";

export interface Recommendation {
  channel: ChannelId;
  audience: string;
  reason: string;
  budget: number;
  costPerRegistration: number;
}

export const MIN_OPTIONS = 4;
/** A campaign that can't buy this many registrations is not worth setting up. */
const MIN_REGISTRATIONS = 3;
const BUDGET_STEP = 10;

/**
 * Turns a brief into 4 to 6 campaign options, best fit first.
 *
 * 1. Keep the channels that reach this audience and have enough lead time.
 * 2. Split the budget by how well each channel fits the audience.
 * 3. While a channel's share is too small to matter, drop it and split again.
 */
export function recommendCampaigns(brief: Brief, now: Date): Recommendation[] {
  const leadDays = daysUntil(brief.date, now);
  const fit = (channel: ChannelId) => CHANNELS[channel].fit[brief.audience];

  let channels = CHANNEL_IDS.filter((id) => fit(id) > 0 && leadDays >= CHANNELS[id].minimumLeadDays).sort(
    (a, b) => fit(b) - fit(a),
  );
  let budgets = splitBudget(brief.paidBudget, channels.map(fit));

  while (channels.length > MIN_OPTIONS) {
    const estimates = channels.map((id, i) => estimateRegistrations(budgets[i]!, CHANNELS[id].costPerRegistration));
    const lowest = Math.min(...estimates);
    if (lowest >= MIN_REGISTRATIONS) break;
    const weakest = estimates.lastIndexOf(lowest);
    channels = channels.filter((_, i) => i !== weakest);
    budgets = splitBudget(brief.paidBudget, channels.map(fit));
  }

  return channels.map((channel, i) => ({
    channel,
    audience: describeAudience(channel, brief),
    reason: explainChoice(channel, brief, leadDays),
    budget: budgets[i]!,
    costPerRegistration: CHANNELS[channel].costPerRegistration,
  }));
}

/** What a set of campaigns should bring in together. */
export const totalEstimate = (options: Pick<Recommendation, "budget" | "costPerRegistration">[]) =>
  options.reduce((sum, { budget, costPerRegistration }) => sum + estimateRegistrations(budget, costPerRegistration), 0);

/** Splits a total by weight in round steps. The first (best fit) channel takes what rounding leaves over. */
export function splitBudget(total: number, weights: number[]): number[] {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const shares = weights.map((weight) => Math.floor((total * weight) / weightSum / BUDGET_STEP) * BUDGET_STEP);
  const leftover = total - shares.reduce((sum, share) => sum + share, 0);
  return shares.map((share, i) => (i === 0 ? share + leftover : share));
}

/**
 * Roughly what it would cost to reach a goal with the same mix of channels,
 * rounded up to the next $100. Null when there is nothing to scale from.
 */
export function budgetToReach(goal: number, current: { budget: number; estimatedRegistrations: number }): number | null {
  if (current.estimatedRegistrations === 0) return null;
  return Math.ceil((goal * current.budget) / current.estimatedRegistrations / 100) * 100;
}

const LINKEDIN_AUDIENCE: Partial<Record<AudienceId, (field: string) => string>> = {
  working_professionals: (field) => `US professionals with 3+ years of experience in ${field}`,
  career_changers: (field) => `US professionals with 5+ years of experience outside ${field}`,
  recent_graduates: (field) => `US bachelor's graduates from the last 3 years with an interest in ${field}`,
};

const META_AUDIENCE: Record<AudienceId, (field: string) => string> = {
  working_professionals: (field) => `Adults 25-44 interested in ${field}`,
  career_changers: (field) => `Adults 28-50 interested in ${field} and changing careers`,
  recent_graduates: (field) => `Adults 21-27 interested in ${field}`,
  // Meta only allows age and location targeting for under-18s.
  high_school_students: () => "Ages 16-18 near campus, by age and location only, plus parents of teenagers",
  parents_families: () => "Parents of teenagers aged 15-18",
  transfer_students: () => "Adults 18-26 near community colleges in the region",
};

function describeAudience(channel: ChannelId, brief: Brief): string {
  const program = PROGRAMS[brief.programId];
  const reach = EVENT_TYPES[brief.eventType].online ? "across the US" : "within 75 miles of campus";
  switch (channel) {
    case "google_search":
      return `People searching “${program.searches[0]}” and similar terms ${reach}`;
    case "linkedin":
      return LINKEDIN_AUDIENCE[brief.audience]?.(program.field) ?? `US professionals interested in ${program.field}`;
    case "meta":
      return META_AUDIENCE[brief.audience](program.field);
    case "retargeting":
      return `Visitors to the ${program.name} pages in the last 90 days who haven't registered`;
    case "email":
      return `${program.name} inquiries and past guests who agreed to email`;
    case "organic":
      return `Followers of ${UNIVERSITY.name}, alumni and faculty networks`;
  }
}

function explainChoice(channel: ChannelId, brief: Brief, leadDays: number): string {
  const audience = AUDIENCES[brief.audience].plural;
  const day = formatDay(brief.date);
  switch (channel) {
    case "google_search":
      return "They are already looking for a program like this, so clicks turn into sign-ups more often. It has the highest cost per registration, so watch it weekly.";
    case "linkedin":
      return `The only channel that targets by job and seniority, which is how you find ${audience}. Fewer sign-ups per dollar, but better matched.`;
    case "meta":
      return `The widest reach for ${audience} and the lowest cost of the paid prospecting channels.`;
    case "retargeting":
      return `They already know the program. A reminder before ${day} costs less than finding someone new.`;
    case "email":
      return leadDays >= 10
        ? `Your warmest list, and ${leadDays} days leaves room for an invitation and two reminders.`
        : `Your warmest list. With ${leadDays} ${leadDays === 1 ? "day" : "days"} to go, send one invitation now and one reminder.`;
    case "organic":
      return "People who follow the university already trust it. The budget covers boosting the best post.";
  }
}
