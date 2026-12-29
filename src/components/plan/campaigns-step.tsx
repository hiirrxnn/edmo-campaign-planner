import { usePlanRequest } from "@/client/use-plan";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { ErrorNotice } from "@/components/ui/error-notice";
import { formatTimestamp } from "@/domain/dates";
import { formatCount, formatMoney } from "@/domain/money";
import type { PlanView } from "@/domain/plan";
import { CampaignOptionCard } from "./campaign-option-card";
import { PlanSummary } from "./plan-summary";

export function CampaignsStep({ plan }: { plan: PlanView }) {
  const { send, error } = usePlanRequest();
  return (
    <div className="grid gap-6 @4xl:grid-cols-[minmax(0,1fr)_20rem] @4xl:items-start">
      <section aria-label="Recommended campaigns">
        {plan.status !== "planning" && <ApprovedNotice plan={plan} />}
        <ErrorNotice error={error} className="mb-4" />
        <ul className="space-y-3">
          {plan.options.map((option) => (
            <CampaignOptionCard
              key={option.id}
              option={option}
              locked={plan.status !== "planning"}
              onChange={(change) => send("PATCH", `/api/plans/${plan.id}/options/${option.id}`, change)}
            />
          ))}
        </ul>
        <EstimateNote />
        {plan.status === "planning" && <RunningTotal plan={plan} />}
      </section>
      <PlanSummary plan={plan} />
    </div>
  );
}

/** Keeps the total in view on narrow screens, where the full summary comes after the campaigns. */
function RunningTotal({ plan: { totals, brief } }: { plan: PlanView }) {
  return (
    <p
      aria-hidden
      className="sticky bottom-3 mt-4 flex flex-wrap justify-between gap-x-4 rounded-xl bg-plum px-4 py-3 text-white shadow-lg @4xl:hidden"
    >
      <span>
        <strong className="font-semibold">{totals.estimatedRegistrations.toLocaleString("en-US")}</strong> of{" "}
        {formatCount(brief.registrationGoal, "registration")}
      </span>
      <span>
        <strong className="font-semibold">{formatMoney(totals.budget)}</strong> of {formatMoney(brief.paidBudget)}
      </span>
    </p>
  );
}

function EstimateNote() {
  return (
    <details className="mt-4 text-sm text-muted">
      <summary className="w-fit font-semibold text-plum">How are registrations estimated?</summary>
      <p className="mt-2 max-w-prose">
        Budget divided by the channel’s cost per registration, rounded down. LinkedIn, Google Search and Meta use published
        benchmarks for what an education lead costs in the US. There is no good benchmark for retargeting, email or organic
        social, so those three are planning assumptions. Replace all of them with your own results as you get them.
      </p>
    </details>
  );
}

function ApprovedNotice({ plan }: { plan: PlanView }) {
  const { send, error } = usePlanRequest();
  return (
    <div className="mb-4 rounded-xl bg-approve-soft p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p>
          <strong className="font-semibold">Approved by {plan.approvedBy}</strong>
          {plan.approvedAt && ` on ${formatTimestamp(plan.approvedAt)}.`}
        </p>
        {plan.status === "in_review" && (
          <ConfirmButton
            size="sm"
            title="Reopen this plan?"
            explanation={`You can change the campaigns again, but the ${formatCount(plan.assets.length, "draft")} and any approvals will be discarded.`}
            confirmLabel="Reopen and discard drafts"
            cancelLabel="Keep the drafts"
            onConfirm={() => send("POST", `/api/plans/${plan.id}/reopen`)}
          >
            Reopen plan
          </ConfirmButton>
        )}
      </div>
      <ErrorNotice error={error} className="mt-3" />
    </div>
  );
}
