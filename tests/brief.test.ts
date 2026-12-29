import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { parseBrief } from "@/domain/brief";
import { campusInstant, formatMoment, formatTime } from "@/domain/dates";
import { priya } from "./support/api";
import { daysFromNow, exampleBrief } from "./support/plans";

describe("campus time", () => {
  it("follows daylight saving in New York, wherever the server runs", () => {
    expect(campusInstant("2027-01-14", "18:00").toISOString()).toBe("2027-01-14T23:00:00.000Z");
    expect(campusInstant("2027-07-14", "18:00").toISOString()).toBe("2027-07-14T22:00:00.000Z");
    // The clocks change at 2 AM on March 14, 2027.
    expect(campusInstant("2027-03-14", "01:30").toISOString()).toBe("2027-03-14T06:30:00.000Z");
    expect(campusInstant("2027-03-14", "03:30").toISOString()).toBe("2027-03-14T07:30:00.000Z");
  });

  it("reads the way people write it", () => {
    expect(formatMoment({ date: "2027-01-14", time: "18:30" })).toBe("Thu, Jan 14 at 6:30 PM ET");
    expect(formatTime("00:00")).toBe("12 AM ET");
    expect(formatTime("12:00")).toBe("12 PM ET");
  });
});

describe("an event brief", () => {
  // 5:30 PM on campus, when it is already the next day in India.
  const now = new Date("2027-01-14T22:30:00Z");
  const errors = (changes: Parameters<typeof exampleBrief>[0]) => {
    try {
      parseBrief(exampleBrief({ date: "2027-01-14", ...changes }), now);
      return [];
    } catch (error) {
      return (error as ZodError).issues.map((issue) => issue.message);
    }
  };

  it("may be for later today, but not for earlier today", () => {
    expect(errors({ time: "18:00" })).toEqual([]);
    expect(errors({ time: "17:00" })).toEqual(["Choose a date and time in the future."]);
  });

  it("needs a budget and goal that make sense", () => {
    expect(errors({ paidBudget: 100 })).toEqual(["Enter a budget of at least $250."]);
    expect(errors({ paidBudget: 999.5 })).toEqual(["Enter the budget in whole dollars."]);
    expect(errors({ registrationGoal: 0 })).toEqual(["Set a goal of at least 1 registration."]);
  });

  it("is checked by the API, which names the fields to fix", async () => {
    const { status, error } = await priya("POST", "/api/plans", exampleBrief({ title: "MBA", date: daysFromNow(-1) }));
    expect(status).toBe(400);
    expect(error?.fields.map(({ field }) => field)).toContain("title");
  });
});
