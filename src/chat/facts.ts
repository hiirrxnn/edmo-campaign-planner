import type { Brief } from "@/domain/brief";
import type { AssetTarget } from "@/domain/assets";
import type { ChannelId } from "@/domain/channels";
import { addDays } from "@/domain/dates";
import type { AudienceId, EventTypeId, ProgramId } from "@/domain/university";

/**
 * Reads facts out of plain language with patterns, so the chat works offline
 * and always gives the same answer. The user sees what was understood on a card
 * before anything is saved.
 */

const EVENT_TYPES: [EventTypeId, RegExp][] = [
  ["webinar", /\bwebinars?\b/i],
  ["info_session", /\binfo(?:rmation)?\s+(?:session|night|evening)s?\b/i],
  ["open_house", /\bopen\s+(?:house|day|evening)s?\b/i],
  ["campus_tour", /\b(?:campus\s+)?tours?\b|\bcampus\s+visits?\b/i],
  ["workshop", /\bworkshops?\b/i],
];

// The first match wins, so "RN to BSN" is tried before "nursing".
const PROGRAMS: [ProgramId, RegExp][] = [
  ["online-mba", /\bmba\b/i],
  ["ms-data-science", /\bdata\s+science\b/i],
  ["med-leadership", /\beducational\s+leadership\b|\bm\.?ed\b/i],
  ["rn-to-bsn", /\brn[\s-]+to[\s-]+bsn\b|\bbsn\b/i],
  ["bs-nursing", /\bnursing\b/i],
  ["bs-computer-science", /\bcomputer\s+science\b|\bcs\b/i],
];

const AUDIENCES: [AudienceId, RegExp][] = [
  ["career_changers", /\bcareer[\s-]+(?:changers?|switchers?)\b/i],
  ["recent_graduates", /\b(?:recent|new)\s+grad(?:uate)?s\b/i],
  ["parents_families", /\bparents?\b|\bfamil(?:y|ies)\b/i],
  ["transfer_students", /\btransfers?\s+students?\b|\btransfers\b/i],
  ["high_school_students", /\bhigh[\s-]+school(?:ers?)?\b/i],
  ["working_professionals", /\bworking\s+(?:professionals?|adults?|people|nurses|teachers)\b|\bprofessionals\b/i],
];

const CHANNELS: [ChannelId, RegExp][] = [
  ["google_search", /\bgoogle\b|\bsearch\s+(?:ads?|campaign)\b/i],
  ["linkedin", /\blinked\s?in\b/i],
  ["meta", /\bmeta\b|\bfacebook\b|\binstagram\b/i],
  ["retargeting", /\b(?:retargeting|remarketing|display)\b/i],
  ["email", /\be-?mails?\b/i],
  ["organic", /\borganic\b|\bsocial\s+post\b/i],
];

const first = <Id>(rules: [Id, RegExp][], text: string): Id | undefined =>
  rules.find(([, pattern]) => pattern.test(text))?.[0];

export const readChannel = (text: string) => first(CHANNELS, text);

export function readTarget(text: string): AssetTarget | undefined {
  if (/\blanding\s+page\b|\bthe\s+page\b/i.test(text)) return { kind: "landing_page", channel: null };
  if (/\bform\b/i.test(text)) return { kind: "form", channel: null };
  const channel = readChannel(text);
  return channel && { kind: "ad", channel };
}

/** Hands out text piece by piece. What one rule has used, the next can't: the 14 in "Jan 14" is never a goal. */
class Reader {
  constructor(private rest: string) {}

  take(...patterns: RegExp[]): string[] | null {
    for (const pattern of patterns) {
      const match = this.rest.match(pattern);
      if (!match) continue;
      this.rest = this.rest.replace(match[0], " ");
      return match;
    }
    return null;
  }
}

/** Everything a message says about an event. Fields it doesn't mention are left out. */
export function readFacts(message: string, today: string): Partial<Brief> {
  const reader = new Reader(message);
  const title = reader.take(
    /["“]([^"”]{5,90})["”]/,
    /\b(?:called|titled|named)\s+([^"”]{5,90}?)(?=\s+(?:on|at|with|for)\s|[.,;]|$)/i,
  );
  const facts: Partial<Brief> = {
    title: title?.[1]?.trim(),
    date: readDate(reader, today),
    time: readTime(reader),
    paidBudget: readBudget(reader),
    registrationGoal: readGoal(reader),
    eventType: first(EVENT_TYPES, message),
    programId: first(PROGRAMS, message),
    audience: first(AUDIENCES, message),
  };
  return Object.fromEntries(Object.entries(facts).filter(([, value]) => value !== undefined));
}

// Dates -----------------------------------------------------------------------

const MONTH =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const SMALL_NUMBERS = ["zero", "one", "two", "three", "four", "five", "six"];

const monthFirst = new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4})\\b)?`, "i");
const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?:,?\\s+(\\d{4}))?\\b`, "i");

function readDate(reader: Reader, today: string): string | undefined {
  const iso = reader.take(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return toDate(today, iso[2]!, iso[3]!, iso[1]);

  const byMonth = reader.take(monthFirst);
  if (byMonth) return toDate(today, monthNumber(byMonth[1]!), byMonth[2]!, byMonth[3]);
  const byDay = reader.take(dayFirst);
  if (byDay) return toDate(today, monthNumber(byDay[2]!), byDay[1]!, byDay[3]);
  // US order: month, then day.
  const slashes = reader.take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);
  if (slashes) return toDate(today, slashes[1]!, slashes[2]!, slashes[3]);

  if (reader.take(/\btomorrow\b/i)) return addDays(today, 1);
  const later = reader.take(/\bin\s+(\d{1,2}|an?|one|two|three|four|five|six)\s+(day|week)s?\b/i);
  if (later) return addDays(today, toNumber(later[1]!) * (later[2]!.toLowerCase() === "week" ? 7 : 1));
  const weekday = reader.take(new RegExp(`\\b(?:(?:on|next|this)\\s+)?(${WEEKDAYS.join("|")})\\b`, "i"));
  if (weekday) {
    const daysAhead = (WEEKDAYS.indexOf(weekday[1]!.toLowerCase()) - new Date(today).getUTCDay() + 7) % 7;
    return addDays(today, daysAhead || 7);
  }
  return undefined;
}

const monthNumber = (name: string) => String(MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1);

function toNumber(word: string): number {
  if (/^an?$/i.test(word)) return 1;
  const spelled = SMALL_NUMBERS.indexOf(word.toLowerCase());
  return spelled === -1 ? Number(word) : spelled;
}

/** Without a year, the next time that day comes around. Undefined for days that don't exist, like Feb 30. */
function toDate(today: string, month: string, day: string, year?: string): string | undefined {
  const build = (y: string | number) => `${y}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const thisYear = Number(today.slice(0, 4));
  const date = year ? build(year) : build(thisYear) >= today ? build(thisYear) : build(thisYear + 1);
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date) ? date : undefined;
}

// Times and amounts -----------------------------------------------------------

function readTime(reader: Reader): string | undefined {
  if (reader.take(/\b(?:at\s+)?(?:noon|midday)\b/i)) return "12:00";
  const twelveHour = reader.take(/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])\.?m\b\.?/i);
  if (twelveHour) {
    const hour = (Number(twelveHour[1]) % 12) + (twelveHour[3]!.toLowerCase() === "p" ? 12 : 0);
    return `${String(hour).padStart(2, "0")}:${twelveHour[2] ?? "00"}`;
  }
  const twentyFourHour = reader.take(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (twentyFourHour) return `${twentyFourHour[1]!.padStart(2, "0")}:${twentyFourHour[2]}`;
  // "At 7" is the evening for 1 to 7, and the morning for 8 to 11.
  const bareHour = reader.take(/\bat\s+(1[0-2]|[1-9])(?=\s*(?:$|[.,;]|(?:on|for|with|and)\b))/i);
  if (!bareHour) return undefined;
  const hour = Number(bareHour[1]);
  return `${String(hour <= 7 ? hour + 12 : hour).padStart(2, "0")}:00`;
}

const AMOUNT = "(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)\\s*(k|thousand)?\\b";

function readBudget(reader: Reader): number | undefined {
  const amount = reader.take(
    new RegExp(`\\$\\s?${AMOUNT}`, "i"),
    new RegExp(`\\b${AMOUNT}\\s*(?:dollars|usd|bucks)\\b`, "i"),
    new RegExp(`\\b(?:budget|spend(?:ing)?)\\b[^\\d$]{0,16}${AMOUNT}`, "i"),
    /\b(\d+(?:\.\d+)?)\s*(k)\b/i,
  );
  return amount ? Math.round(Number(amount[1]!.replaceAll(",", "")) * (amount[2] ? 1000 : 1)) : undefined;
}

/** For answers that can only be money: "$1,000", "1k" or a bare "1000". */
export const readAmount = (text: string) =>
  readBudget(new Reader(text)) ?? readBudget(new Reader(text.replace(/\d/, "$$$&")));

function readGoal(reader: Reader): number | undefined {
  const goal = reader.take(
    /\b(\d[\d,]*)\s+(?:new\s+|more\s+|high\s+school\s+|transfer\s+)?(?:registrations?|registrants?|sign[\s-]?ups?|attendees|people|students|guests|rsvps?)\b/i,
    /\b(?:goal|target|aim(?:ing)?)\b[^\d$]{0,16}(\d[\d,]*)\b/i,
  );
  return goal ? Number(goal[1]!.replaceAll(",", "")) : undefined;
}
