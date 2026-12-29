import { describe, expect, it } from "vitest";
import { estimateRegistrations } from "@/domain/channels";
import { addDays, campusToday } from "@/domain/dates";
import { budgetToReach, recommendCampaigns, splitBudget } from "@/domain/recommend";
import { AUDIENCE_IDS } from "@/domain/university";
import { exampleBrief } from "./support/plans";

const now = new Date("2026-12-29T17:00:00Z");
const inDays = (days: number) => addDays(campusToday(now), days);
const channels = (options: { channel: string }[]) => options.map((option) => option.channel);

describe("recommended campaigns", () => {
  it("are 4 to 6 options that spend exactly the budget, whatever the brief", () => {
    for (const audience of AUDIENCE_IDS) {
      for (const days of [0, 1, 3, 7, 30]) {
        for (const paidBudget of [250, 999, 4000, 250_000]) {
          const options = recommendCampaigns(exampleBrief({ audience, date: inDays(days), paidBudget }), now);
          const context = `${audience}, ${days} days, $${paidBudget}`;
          expect(options.length, context).toBeGreaterThanOrEqual(4);
          expect(options.length, context).toBeLessThanOrEqual(6);
          expect(new Set(channels(options)).size, context).toBe(options.length);
          expect(options.reduce((sum, option) => sum + option.budget, 0), context).toBe(paidBudget);
          expect(options.every((option) => option.audience && option.reason && option.budget > 0), context).toBe(true);
        }
      }
    }
  });

  it("follow the audience: LinkedIn for professionals, Meta for high school students", () => {
    const date = inDays(30);
    const professionals = recommendCampaigns(exampleBrief({ audience: "working_professionals", date }), now);
    const students = recommendCampaigns(exampleBrief({ audience: "high_school_students", date }), now);
    expect(channels(professionals)[0]).toBe("linkedin");
    expect(channels(students)[0]).toBe("meta");
    expect(channels(students)).not.toContain("linkedin");
  });

  it("leave out channels that need more time than there is", () => {
    const nextWeek = recommendCampaigns(exampleBrief({ date: inDays(7) }), now);
    const tomorrow = recommendCampaigns(exampleBrief({ date: inDays(1) }), now);
    expect(channels(nextWeek)).toEqual(expect.arrayContaining(["linkedin", "retargeting"]));
    expect(channels(tomorrow)).toEqual(["google_search", "meta", "email", "organic"]);
  });

  it("leave out a channel whose share would buy next to nothing", () => {
    const withBudget = (paidBudget: number) =>
      channels(recommendCampaigns(exampleBrief({ date: inDays(30), paidBudget }), now));
    expect(withBudget(4000)).toContain("google_search");
    expect(withBudget(500)).not.toContain("google_search");
  });
});

describe("the arithmetic", () => {
  it("estimates registrations as budget ÷ cost, without rounding up", () => {
    expect(estimateRegistrations(1000, 64)).toBe(15);
    expect(estimateRegistrations(63, 64)).toBe(0);
  });

  it("splits a budget in round steps and gives the remainder to the first campaign", () => {
    expect(splitBudget(1000, [2, 1, 1])).toEqual([500, 250, 250]);
    expect(splitBudget(100, [1, 1, 1])).toEqual([40, 30, 30]);
  });

  it("says what a goal would cost with the same mix, rounded up to $100", () => {
    expect(budgetToReach(300, { budget: 4000, estimatedRegistrations: 104 })).toBe(11_600);
    expect(budgetToReach(300, { budget: 10, estimatedRegistrations: 0 })).toBeNull();
  });
});
