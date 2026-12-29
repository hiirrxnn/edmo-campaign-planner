import type { AudienceId } from "./university";

/**
 * The channel catalogue: names, costs and length limits. The checks and the editor
 * read everything they need from here.
 *
 * A new channel also needs an audience and a reason (`recommend.ts`), copy
 * (`template.ts`), an icon and a preview. TypeScript points to each of those. It can't
 * point to the words people use for the channel in the chat (`chat/facts.ts`), or to
 * the note about estimates in `campaigns-step.tsx`.
 */

export const CHANNEL_IDS = ["google_search", "linkedin", "meta", "retargeting", "email", "organic"] as const;
export type ChannelId = (typeof CHANNEL_IDS)[number];

/** One piece of text with a length limit, used for ads and the landing page. */
export interface CopyField {
  key: string;
  label: string;
  /** Most characters the channel shows. Approval is blocked above this. */
  limit: number;
  multiline?: boolean;
}

export interface Channel {
  name: string;
  /** What to call this channel's draft in a sentence: "Google Search ad", "email". */
  assetName: string;
  /** Planning cost in US dollars for one event registration. */
  costPerRegistration: number;
  /** Where that cost comes from. The README lists the sources. */
  costBasis: "benchmark" | "assumption";
  fields: CopyField[];
  /** How well the channel reaches each audience. 0 means "don't recommend it". */
  fit: Record<AudienceId, number>;
  /** Days of lead time the channel needs to be worth running. */
  minimumLeadDays: number;
}

export const CHANNELS: Record<ChannelId, Channel> = {
  google_search: {
    name: "Google Search",
    assetName: "Google Search ad",
    costPerRegistration: 77,
    costBasis: "benchmark",
    // Responsive search ads need at least three headlines and two descriptions.
    fields: [
      { key: "headline1", label: "Headline 1", limit: 30 },
      { key: "headline2", label: "Headline 2", limit: 30 },
      { key: "headline3", label: "Headline 3", limit: 30 },
      { key: "description1", label: "Description 1", limit: 90, multiline: true },
      { key: "description2", label: "Description 2", limit: 90, multiline: true },
    ],
    fit: {
      working_professionals: 4,
      career_changers: 4,
      recent_graduates: 4,
      high_school_students: 3,
      parents_families: 3,
      transfer_students: 4,
    },
    minimumLeadDays: 0,
  },
  linkedin: {
    name: "LinkedIn",
    assetName: "LinkedIn ad",
    costPerRegistration: 64,
    costBasis: "benchmark",
    fields: [
      { key: "introText", label: "Intro text", limit: 150, multiline: true },
      { key: "headline", label: "Headline", limit: 70 },
    ],
    fit: {
      working_professionals: 5,
      career_changers: 4,
      recent_graduates: 3,
      high_school_students: 0,
      parents_families: 0,
      transfer_students: 0,
    },
    minimumLeadDays: 3,
  },
  meta: {
    name: "Meta",
    assetName: "Meta ad",
    costPerRegistration: 28,
    costBasis: "benchmark",
    fields: [
      { key: "primaryText", label: "Primary text", limit: 150, multiline: true },
      { key: "headline", label: "Headline", limit: 27 },
    ],
    fit: {
      working_professionals: 2,
      career_changers: 3,
      recent_graduates: 4,
      high_school_students: 5,
      parents_families: 5,
      transfer_students: 4,
    },
    minimumLeadDays: 0,
  },
  retargeting: {
    name: "Retargeting",
    assetName: "retargeting ad",
    costPerRegistration: 20,
    costBasis: "assumption",
    fields: [
      { key: "headline", label: "Short headline", limit: 30 },
      { key: "longHeadline", label: "Long headline", limit: 90 },
      { key: "description", label: "Description", limit: 90, multiline: true },
    ],
    fit: {
      working_professionals: 2,
      career_changers: 2,
      recent_graduates: 2,
      high_school_students: 2,
      parents_families: 2,
      transfer_students: 2,
    },
    // It takes about a week of site visits to build a list worth advertising to.
    minimumLeadDays: 7,
  },
  email: {
    name: "Email",
    assetName: "email",
    costPerRegistration: 6,
    costBasis: "assumption",
    fields: [
      { key: "subject", label: "Subject", limit: 60 },
      { key: "preheader", label: "Preview text", limit: 100 },
      { key: "body", label: "Body", limit: 1500, multiline: true },
    ],
    // Email is the cheapest channel but a list is finite, so extra money stops helping early.
    fit: {
      working_professionals: 1,
      career_changers: 1,
      recent_graduates: 1,
      high_school_students: 1,
      parents_families: 1,
      transfer_students: 1,
    },
    minimumLeadDays: 0,
  },
  organic: {
    name: "Organic social",
    assetName: "organic post",
    costPerRegistration: 12,
    costBasis: "assumption",
    fields: [{ key: "post", label: "Post", limit: 2200, multiline: true }],
    fit: {
      working_professionals: 1,
      career_changers: 1,
      recent_graduates: 1,
      high_school_students: 1,
      parents_families: 1,
      transfer_students: 1,
    },
    minimumLeadDays: 0,
  },
};

export const estimateRegistrations = (budget: number, costPerRegistration: number) =>
  Math.floor(budget / costPerRegistration);
