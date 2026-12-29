import { MAX_PAID_BUDGET, type Brief } from "@/domain/brief";
import { CHANNELS, estimateRegistrations } from "@/domain/channels";
import { formatCount, formatMoney } from "@/domain/money";
import { budgetToReach, recommendCampaigns, totalEstimate } from "@/domain/recommend";

/** Tells the user whether the goal is realistic before they save the brief. */
export function BudgetForecast({ brief, now }: { brief: Brief | null; now: Date }) {
  if (!brief) {
    return (
      <p className="text-muted">
        Fill in the brief to see how many registrations the budget could bring, and whether that covers your goal.
      </p>
    );
  }

  const campaigns = recommendCampaigns(brief, now);
  const estimatedRegistrations = totalEstimate(campaigns);
  const short = brief.registrationGoal - estimatedRegistrations;
  const enough = budgetToReach(brief.registrationGoal, { budget: brief.paidBudget, estimatedRegistrations });

  return (
    <>
      <p>
        <strong className="block font-display text-4xl font-semibold text-plum">
          {estimatedRegistrations.toLocaleString("en-US")}
        </strong>
        estimated registrations from {formatMoney(brief.paidBudget)} over {formatCount(campaigns.length, "campaign")}
      </p>
      <p className="mt-3">
        {short <= 0
          ? `That covers your goal of ${brief.registrationGoal.toLocaleString("en-US")}.`
          : `That is ${short.toLocaleString("en-US")} short of your goal of ${brief.registrationGoal.toLocaleString("en-US")}.`}
        {short > 0 && enough !== null && enough <= MAX_PAID_BUDGET && ` A budget of about ${formatMoney(enough)} would cover it.`}
      </p>
      <table className="mt-5 w-full text-sm">
        <thead className="text-left text-muted">
          <tr>
            <th className="pb-2 font-medium">Campaign</th>
            <th className="pb-2 text-right font-medium">Budget</th>
            <th className="pb-2 text-right font-medium">Estimate</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {campaigns.map(({ channel, budget, costPerRegistration }) => (
            <tr key={channel} className="border-t border-line">
              <td className="py-2">{CHANNELS[channel].name}</td>
              <td className="py-2 text-right">{formatMoney(budget)}</td>
              <td className="py-2 text-right">{estimateRegistrations(budget, costPerRegistration)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
