import { describe, expect, it } from "vitest";
import { findPromises } from "@/domain/promises";

const kinds = (text: string) => findPromises(text).map((finding) => finding.kind);

describe("wording that promises admission", () => {
  it.each([
    "Guaranteed admission to the Online MBA",
    "Guaranteed Admission",
    "We guarantee your acceptance",
    "Admission is guaranteed when you attend",
    "Admission guaranteed!",
    "Attend and you'll be accepted",
    "Attend and you\u2019ll be accepted",
    "You will definitely get accepted",
    "Join us and you will get in",
    "You're guaranteed to get in",
    "Everyone who applies gets in",
    "Get accepted on the spot",
    "Secure your place in the program",
    "100% acceptance for attendees",
    "No GMAT, guaranteed admission",
    "Don't miss guaranteed admission",
    "Not only guaranteed admission but a free laptop",
    "Automatic admission for webinar guests",
  ])("blocks: %s", (text) => {
    expect(kinds(text)).toContain("admission");
  });
});

describe("wording that promises an outcome", () => {
  it.each([
    "Guaranteed job placement",
    "Job placement guaranteed",
    "Land your dream job",
    "You'll land a better job within a year",
    "You will get promoted",
    "Double your salary",
    "Boost your earning potential",
    "Graduates earn $120,000 in year one",
    "Earn six figures",
    "A degree that ensures your success",
    "98% of our graduates are employed",
    "100% job placement",
    "Guaranteed scholarship for every guest",
    "Get the promotion you deserve",
    "We promise career success",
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
    // The event itself.
    "Save your seat",
    "Reserve your free seat at the webinar",
    "Secure your spot at the open house",
    "Your seat is guaranteed",
    "You will be admitted to the webinar room five minutes early",
    // Ordinary marketing language.
    "Ask admissions anything",
    "Ensure your application materials are complete",
    "You'll get career advice from our alumni",
    "You will earn your degree in 24 months",
    "Certain careers need a license",
    "100% online with evening classes",
    "Get a job search plan from career services",
    "20% tuition discount for employed nurses",
    "Instant admission decisions are not offered",
    "We'll get in touch with the details",
    "Tuition, scholarships and financial aid",
    "How the schedule fits around a full-time job",
  ])("allows: %s", (text) => {
    expect(findPromises(text)).toEqual([]);
  });
});

it("quotes the words that need to change", () => {
  expect(findPromises("Join us. Guaranteed admission for guests.")).toEqual([
    { kind: "admission", excerpt: "Guaranteed admission" },
  ]);
});
