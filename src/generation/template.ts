import type { CopyContent, FormContent } from "@/domain/assets";
import { consentField, EMAIL_FIELD, toDraft } from "@/domain/assets";
import type { Brief } from "@/domain/brief";
import type { ChannelId } from "@/domain/channels";
import { countCharacters } from "@/domain/checks";
import { formatDay, formatMoment } from "@/domain/dates";
import { landingPageUrl } from "@/domain/links";
import { sentenceCase } from "@/domain/text";
import { AUDIENCES, EVENT_TYPES, PROGRAMS, UNIVERSITY } from "@/domain/university";
import type { TextGenerator } from "./generator";

/**
 * Writes drafts from templates, with no network. Each asset has three variants
 * and "Regenerate" moves to the next one. A test runs every program, event,
 * audience and variant through the approval checks.
 */
export const templateGenerator: TextGenerator = {
  async generate({ target, brief, variation }) {
    const facts = gatherFacts(brief);
    const variants =
      target.kind === "ad" ? AD_VARIANTS[target.channel](facts) : target.kind === "form" ? form(facts) : landingPage(facts);
    return { draft: toDraft(target, variants[variation % variants.length]), writtenBy: "template" };
  },
};

type Facts = ReturnType<typeof gatherFacts>;

function gatherFacts(brief: Brief) {
  return {
    title: brief.title,
    program: PROGRAMS[brief.programId],
    event: EVENT_TYPES[brief.eventType],
    audience: AUDIENCES[brief.audience],
    day: formatDay(brief.date),
    when: formatMoment(brief),
    link: landingPageUrl(brief),
  };
}

/** Returns the first candidate that fits the limit, or the last one cut at a word. */
export function fit(limit: number, ...candidates: string[]): string {
  const fitting = candidates.find((text) => countCharacters(text) <= limit);
  if (fitting !== undefined) return fitting;
  const words = candidates.at(-1)!.split(" ");
  while (words.length > 1 && countCharacters(words.join(" ")) > limit) words.pop();
  return words.join(" ").slice(0, limit);
}

const titleCase = (text: string) => text.split(" ").map(sentenceCase).join(" ");
const bullets = (items: string[], mark: string) => items.map((item) => `${mark} ${sentenceCase(item)}`).join("\n");

const AD_VARIANTS: Record<ChannelId, (facts: Facts) => CopyContent[]> = {
  google_search: ({ program, event, audience, day, when }) => [
    {
      headline1: fit(30, `${program.shortName} ${titleCase(event.label)}`, program.shortName),
      headline2: fit(30, when, day),
      headline3: "Free. Register Today",
      description1: fit(90, `See how the ${program.name} works: ${program.format}.`, `See how the ${program.shortName} works.`),
      description2: `Bring your questions. Admissions staff answer them live on ${day}.`,
    },
    {
      headline1: fit(30, `Explore the ${program.shortName}`, `Explore ${program.shortName}`),
      headline2: fit(30, `Free ${titleCase(event.label)}, ${day}`, `Free Event, ${day}`),
      headline3: "Ask Admissions Anything",
      description1: fit(
        90,
        `${sentenceCase(program.format)}. Find out if the ${program.shortName} fits your plans.`,
        `Find out if the ${program.shortName} fits your plans.`,
      ),
      description2: fit(
        90,
        `Free ${event.noun} for ${audience.plural}. Registration takes a minute.`,
        `Free ${event.noun}. Registration takes a minute.`,
      ),
    },
    {
      headline1: fit(30, `Is the ${program.shortName} for You?`, `${program.shortName} Q&A`),
      headline2: `${event.online ? "Live Online" : "On Campus"}, ${day}`,
      headline3: "No Cost to Attend",
      description1: fit(
        90,
        `We'll cover ${program.topics[0]}, and answer your questions.`,
        "Get answers on cost, schedule and how to apply.",
      ),
      description2: `Hosted by ${UNIVERSITY.name} admissions. No application needed to attend.`,
    },
  ],

  linkedin: ({ program, event, audience, day, when }) => [
    {
      introText: fit(
        150,
        `${program.name}: ${program.format}. Join our free ${event.noun} on ${when} and ask how it would fit your week.`,
        `Join our free ${event.noun} about the ${program.name} on ${when}.`,
      ),
      headline: fit(70, `${program.name}: free ${event.noun}, ${day}`, `Free ${event.noun}, ${day}`),
    },
    {
      introText: fit(
        150,
        `${audience.hook} Our free ${event.noun} on ${when} covers ${program.topics[0]}.`,
        `${audience.hook} Join our free ${event.noun} on ${when}.`,
      ),
      headline: fit(70, `Is the ${program.name} right for you? Ask us live`, "Is it right for you? Ask us live"),
    },
    {
      introText: fit(
        150,
        `What does a week in the ${program.name} look like? Find out at our free ${event.noun} on ${when}.`,
        `Find out what the ${program.name} is like on ${when}.`,
      ),
      headline: fit(70, `A free ${event.noun} for ${audience.plural}, ${day}`, `A free ${event.noun}, ${day}`),
    },
  ],

  meta: ({ program, event, audience, day, when }) => [
    {
      primaryText: fit(
        150,
        `${audience.hook} Join our free ${event.noun} on ${when} and ask about schedule, cost and applying.`,
        `${audience.hook} Join our free ${event.noun} on ${when}.`,
      ),
      headline: fit(27, `Free ${event.noun}, ${day}`, `Free event, ${day}`),
    },
    {
      primaryText: fit(
        150,
        `Questions about the ${program.name}? Bring them to our free ${event.noun} on ${when}. We'll cover ${program.topics[2]}.`,
        `Questions about the ${program.name}? Bring them to our free ${event.noun} on ${when}.`,
      ),
      headline: `Ask us live on ${day}`,
    },
    {
      primaryText: fit(
        150,
        `${sentenceCase(program.format)}. See what the ${program.name} is like at our free ${event.noun} on ${when}.`,
        `See what the ${program.name} is like on ${when}.`,
      ),
      headline: fit(27, `Meet the ${program.shortName}`, "See the program up close"),
    },
  ],

  retargeting: ({ program, event, day, when }) => [
    {
      headline: "Still Have Questions?",
      longHeadline: fit(90, `Get answers about the ${program.name} at our free ${event.noun} on ${day}`, `Get answers on ${day}`),
      description: "Ask admissions staff about cost, schedule and how to apply. Free to attend.",
    },
    {
      headline: fit(30, `${program.shortName}, ${day}`),
      longHeadline: fit(90, `Thinking about the ${program.name}? Come and ask us on ${when}`, `Come and ask us on ${when}`),
      description: `A free ${event.noun} with time for questions. Registration takes a minute.`,
    },
    {
      headline: "Let's Talk It Through",
      longHeadline: fit(90, `One free ${event.noun}, all your questions about the ${program.name}`, "Bring all your questions"),
      description: fit(90, `Join us on ${when}. No application needed to attend.`),
    },
  ],

  email: ({ program, event, audience, day, when }) => {
    const signOff = `See you there,\nThe Admissions Team\n${UNIVERSITY.name}`;
    const agenda = bullets(program.topics, "-");
    return [
      {
        subject: fit(60, `You're invited: ${program.shortName} ${event.noun}, ${day}`, `You're invited: ${day}`),
        preheader: fit(100, `Free, on ${when}. Bring your questions.`),
        body: `Hi {{first_name}},\n\nYou asked us about the ${program.name}, so we'd like to invite you to a free ${event.noun} on ${when}.\n\nWe'll cover:\n${agenda}\n\n${event.callToAction}: {{registration_link}}\n\n${signOff}`,
      },
      {
        subject: fit(60, `Your ${program.shortName} questions, answered live`, "Your questions, answered live"),
        preheader: fit(100, `Join our free ${event.noun} on ${when}.`),
        body: `Hi {{first_name}},\n\n${audience.hook} On ${when} we'll walk through the ${program.name} and take your questions live:\n\n${agenda}\n\nIt's free, and you don't need to have applied.\n\n${event.callToAction}: {{registration_link}}\n\n${signOff}`,
      },
      {
        subject: fit(60, `${day}: see how the ${program.shortName} works`, `See how it works on ${day}`),
        preheader: fit(100, `${sentenceCase(program.format)}. Hear how it runs.`, "Hear how the program runs."),
        body: `Hi {{first_name}},\n\nThe ${program.name} runs like this: ${program.format}. The best way to see if that suits you is to ask the people who run admissions.\n\nJoin our free ${event.noun} on ${when}.\n\nOn the agenda:\n${agenda}\n\n${event.callToAction}: {{registration_link}}\n\n${signOff}`,
      },
    ];
  },

  organic: ({ program, event, audience, link, when }) => [
    {
      post: `Questions about the ${program.name}? Bring them.\n\nWe're hosting a free ${event.noun} on ${when}. We'll cover:\n${bullets(program.topics, "•")}\n\nRegister: ${link}`,
    },
    {
      post: `${audience.hook}\n\nJoin us on ${when} for a free ${event.noun} about the ${program.name}. No application needed, and there's plenty of time for questions.\n\nKnow someone who should be there? Tag them.\n\n${link}`,
    },
    {
      post: `The ${program.name} at a glance: ${program.format}.\n\nWant the detail? Our admissions team is running a free ${event.noun} on ${when}, starting with ${program.topics[0]}.\n\nSign up: ${link}`,
    },
  ],
};

function landingPage({ title, program, event, audience, when }: Facts): CopyContent[] {
  const place = event.online ? "Online" : "On campus";
  const shared = {
    headline: title,
    takeaway1: sentenceCase(program.topics[0]),
    takeaway2: sentenceCase(program.topics[1]),
    takeaway3: sentenceCase(program.topics[2]),
    cta: event.callToAction,
    disclaimer: `Attending this event is optional and does not guarantee admission to ${UNIVERSITY.name}.`,
  };
  return [
    {
      ...shared,
      subheadline: `${when}. ${place} and free.`,
      body: `${audience.hook} Join ${UNIVERSITY.name} for a free ${event.noun} about the ${program.name}: ${program.format}. You'll hear how the program runs from the admissions team, and there's time for your questions.`,
    },
    {
      ...shared,
      subheadline: `A free ${event.noun} on ${when}`,
      body: `Choosing a program is easier when you can ask questions. Our admissions team will walk through the ${program.name} (${program.format}) and answer what you ask. You don't need to have applied.`,
    },
    {
      ...shared,
      subheadline: `${place}, ${when}`,
      body: `See whether the ${program.name} suits you before you apply. In this free ${event.noun} we'll explain how the program runs, what it costs and what we look for in an application.`,
    },
  ];
}

function form({ program, event }: Facts): FormContent[] {
  const build = (question: string, options: string[]): FormContent => ({
    heading: `Register for the ${program.shortName} ${event.noun}`,
    fields: [
      { type: "text", label: "First name", required: true, options: [] },
      { type: "text", label: "Last name", required: true, options: [] },
      EMAIL_FIELD,
      { type: "select", label: question, required: false, options },
      consentField(program.name),
    ],
    submitLabel: event.callToAction,
  });
  return [
    build("When would you like to start?", ["Within 6 months", "In 6 to 12 months", "Just exploring"]),
    build("What should we cover first?", program.topics.map(sentenceCase)),
    build("Where are you in your search?", ["Just starting", "Comparing programs", "Ready to apply"]),
  ];
}
