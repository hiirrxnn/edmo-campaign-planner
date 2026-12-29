import { describe, expect, it } from "vitest";
import { findPromises } from "@/domain/promises";

const kinds = (text: string) => findPromises(text).map((finding) => finding.kind);

describe("wording that promises admission", () => {
  it.each([
    // A sure word, before or after.
    "Guaranteed admission to the Online MBA",
    "Guaranteed Admission",
    "We guarantee your acceptance",
    "We guarantee that you will be admitted",
    "You're guaranteed to get in",
    "You are sure to get in",
    "Risk-free admission",
    "100% acceptance for attendees",
    "Automatic admission for webinar guests",
    "A guaranteed path into our nursing program",
    "Admission is guaranteed when you attend",
    "Admission to the Online MBA program is guaranteed",
    "Admission is a formality",
    "Attendees are admitted automatically",
    // No sure word, but the same promise.
    "Attend and you'll be accepted",
    "You will definitely get accepted",
    "Your application will be approved",
    "Everyone who applies gets in",
    "All attendees will be admitted",
    "Everyone qualifies",
    "We accept everyone who applies",
    "Get accepted on the spot",
    "Join us and be admitted",
    "Join us on May 12 to get admitted",
    "Join us and you will get in",
    "Get into the MBA program, no questions asked",
    "Secure your place in the program",
    "Reserve your place in the MS in Data Science",
    "Get your acceptance letter at the event",
    "Attend this webinar and you're in",
    "Same-day admission",
    "Attend and skip the admissions process",
    // A "no" that doesn't deny the promise.
    "No one gets turned away",
    "No GMAT, guaranteed admission",
    "Don't miss guaranteed admission",
    "Not only guaranteed admission but a free laptop",
    // Punctuation doesn't hide it.
    "Admission guaranteed!",
    "Admission \u2014 guaranteed",
    "No exam \u2013 guaranteed admission",
    "\u201cGuaranteed\u201d admission",
    "Attend and you\u2019ll be accepted",
  ])("blocks: %s", (text) => {
    expect(kinds(text)).toContain("admission");
  });
});

describe("wording that promises an outcome", () => {
  it.each([
    "Guaranteed job placement",
    "100% job placement",
    "We guarantee every one of our graduates a job",
    "A sure path to a senior role",
    "A degree that ensures your success",
    "We promise career success",
    "Guaranteed scholarship for every guest",
    "Job placement guaranteed",
    "Money-back job guarantee",
    "Your dream job awaits",
    "Land your dream job",
    "Every student gets a job",
    "Graduate with a job offer",
    "Get the promotion you deserve",
    "You'll land a better job within a year",
    "In a few months you'll have a new job",
    "You will succeed with this degree",
    "Our graduates always find work",
    "Job offers for every graduate",
    "You will get promoted",
    "Get hired within 90 days",
    "That's why our graduates get hired",
    "Employers are waiting to hire you",
    "We'll place you in a top company",
    "Double your salary",
    "Learn how to double your salary",
    "Your salary will double",
    "Boost your earning potential",
    "Earn more money after one year",
    "A degree that pays for itself",
    // Figures need evidence this tool can't check.
    "Graduates earn $120,000 in year one",
    "You will make $100,000 a year",
    "Earn six figures",
    "98% of our graduates are employed",
    "Nine in ten graduates found jobs",
    "Our alumni earn 40% more",
  ])("blocks: %s", (text) => {
    expect(kinds(text)).toContain("outcome");
  });
});

describe("wording that is fine", () => {
  it.each([
    // Disclaimers, which compliance teams ask for.
    "Attending this event does not guarantee admission.",
    "Attending does not, by itself, guarantee admission.",
    "Admission is not guaranteed.",
    "There is no guarantee of admission or employment.",
    "This event isn't a guarantee of admission",
    "We can't promise a job, but we can answer your questions",
    "Attending does not mean that you will be admitted",
    "Scholarships are not guaranteed",
    "We guarantee neither admission nor employment",
    "No school can guarantee you a job",
    "There's no such thing as a guaranteed job",
    "Beware of anyone who guarantees admission",
    "Not everyone gets accepted",
    // Asking about a result, or leaving it open.
    "Learn how to get hired",
    "Want to get hired? Start with the skills",
    "Our advisors help you find a job that fits",
    "You may get a scholarship",
    "If you are admitted, classes start in August",
    "Students who get accepted hear from us in May",
    "Everyone who is admitted in May gets a call",
    "Some students receive a scholarship",
    "To get admitted, you need a bachelor's degree",
    "Can an MBA get you promoted?",
    // The event itself.
    "Save your seat",
    "Reserve your free seat at the webinar",
    "Secure your spot at the open house",
    "Save your spot in the MS in Data Science webinar",
    "Your seat is guaranteed",
    "Admission is free and your seat is guaranteed",
    "You will be admitted to the webinar room five minutes early",
    "Everyone gets in free",
    // Ordinary marketing language.
    "Ask admissions anything",
    "Learn more about the Online MBA",
    "Ensure your application materials are complete",
    "Ensure your job allows evening classes",
    "You'll get career advice from our alumni",
    "You will earn your degree in 24 months",
    "Certain careers need a license",
    "Admission to certain programs requires an audition",
    "Join the admission waiting list",
    "100% online with evening classes",
    "A 100% online degree",
    "100% online with rolling admission",
    "Get a job search plan from career services",
    "Get a job description for each role",
    "Walk into your next job interview prepared",
    "Get help with your job search",
    "Get in-person advice",
    "We promise clear answers on scholarships",
    "All applicants are automatically considered for scholarships",
    "We accept all applicants who meet the requirements",
    "20% tuition discount for employed nurses",
    "Scholarships for families with income under $60,000",
    "Instant admission decisions are not offered",
    "We'll get in touch with the details",
    "Skip the application fee",
    "Earn more credits each term",
    "Tuition, scholarships and financial aid",
    "How the schedule fits around a full-time job",
  ])("allows: %s", (text) => {
    expect(findPromises(text)).toEqual([]);
  });
});

/** Known gaps, which is why a person approves every draft. If a rule learns to catch one, move it up. */
describe("wording the rules can't recognize yet", () => {
  it.each([
    "Your admission is in the bag",
    "Your acceptance is just one webinar away",
    "An MBA is your ticket to a promotion",
    "Start work the day you graduate",
  ])("misses: %s", (text) => {
    expect(findPromises(text)).toEqual([]);
  });
});

it("quotes the words that need to change", () => {
  expect(findPromises("Join us. Guaranteed admission for guests.")).toEqual([
    { kind: "admission", excerpt: "Guaranteed admission" },
  ]);
});
