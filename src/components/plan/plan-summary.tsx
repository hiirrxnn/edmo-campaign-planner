import { usePlanRequest } from "@/client/use-plan";
import { Button } from "@/components/ui/button";
import { ErrorNotice } from "@/components/ui/error-notice";
import { Meter } from "@/components/ui/meter";
import { formatCount, formatMoney } from "@/domain/money";
import type { PlanView } from "@/domain/plan";
import { budgetToReach } from "@/domain/recommend";

/** The running total of the selected campaigns against the goal and the budget. */
export function PlanSummary({ plan }: { plan: PlanView }) {
  const { send, pending, error } = usePlanRequest();
  const { totals, brief, gates } = plan;
  const planning = plan.status === "planning";
  const unspent = brief.paidBudget - totals.budget;

  return (
    <section aria-label="Plan summary" className="rounded-2xl border border-line bg-surface p-5 @4xl:sticky @4xl:top-6">
      <div className="grid gap-6 @xl:grid-cols-2 @4xl:grid-cols-1">
        <div>
          <p className="mb-3">
            <strong className="block font-display text-4xl font-semibold">
              {totals.estimatedRegistrations.toLocaleString("en-US")}
            </strong>
            estimated registrations
          </p>
          <Meter
            label="Estimated registrations against the goal"
            value={totals.estimatedRegistrations}
            target={brief.registrationGoal}
            targetLabel={`Goal ${brief.registrationGoal.toLocaleString("en-US")}`}
            valueText={`${totals.estimatedRegistrations} of ${brief.registrationGoal}`}
            over="good"
          />
          <p className="mt-2">{describeGoal(plan)}</p>
        </div>

        <div>
          <p className="mb-3 @xl:max-@4xl:mt-4">
            <strong className="font-display text-xl font-semibold">{formatMoney(totals.budget)}</strong> planned
          </p>
          <Meter
            label="Planned spend against the budget"
            value={totals.budget}
            target={brief.paidBudget}
            targetLabel={`Budget ${formatMoney(brief.paidBudget)}`}
            valueText={`${formatMoney(totals.budget)} of ${formatMoney(brief.paidBudget)}`}
            over="bad"
          />
          {planning && unspent !== 0 && totals.selected > 0 && (
            <div className="mt-2">
              <p className={unspent < 0 ? "font-medium text-danger" : ""}>
                {unspent > 0 ? `${formatMoney(unspent)} isn’t planned yet.` : `${formatMoney(-unspent)} over budget.`}
              </p>
              <Button
                size="sm"
                className="mt-2"
                busy={pending}
                onClick={() => send("POST", `/api/plans/${plan.id}/spread-budget`)}
              >
                {unspent > 0 ? "Spread it over the campaigns" : "Scale down to fit"}
              </Button>
            </div>
          )}
        </div>
      </div>

      {planning && (
        <div className="mt-6 border-t border-line pt-5">
          <Button
            variant="approve"
            className="w-full"
            busy={pending}
            disabled={!gates.approvePlan.open}
            onClick={() => send("POST", `/api/plans/${plan.id}/approve`, { revision: plan.revision })}
          >
            Approve {formatCount(totals.selected, "campaign")}
          </Button>
          {gates.approvePlan.open ? (
            <p className="mt-2.5 text-sm text-muted">Approving writes the drafts. Nothing goes live yet.</p>
          ) : (
            <ul className="mt-2.5 space-y-1 text-sm font-medium text-danger">
              {gates.approvePlan.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          )}
          <ErrorNotice error={error} className="mt-3" />
        </div>
      )}
    </section>
  );
}

function describeGoal({ totals, brief, status }: PlanView): string {
  const difference = totals.estimatedRegistrations - brief.registrationGoal;
  if (difference === 0) return "Exactly on your goal.";
  if (difference > 0) return `${difference.toLocaleString("en-US")} above your goal.`;
  const shortfall = `${(-difference).toLocaleString("en-US")} short of your goal.`;
  const enough = budgetToReach(brief.registrationGoal, totals);
  if (status !== "planning" || enough === null) return shortfall;
  if (enough <= brief.paidBudget) return `${shortfall} This mix needs about ${formatMoney(enough)}, which your budget covers.`;
  return `${shortfall} This mix needs about ${formatMoney(enough)}, so move money to cheaper channels or raise the budget in the brief.`;
}
