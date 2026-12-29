import { CircleCheck, Rocket } from "lucide-react";
import Link from "next/link";
import { usePlanRequest } from "@/client/use-plan";
import { buttonStyle } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { ErrorNotice } from "@/components/ui/error-notice";
import { CHANNELS } from "@/domain/channels";
import { formatTimestamp } from "@/domain/dates";
import { landingPageUrl } from "@/domain/links";
import { formatCount, formatMoney } from "@/domain/money";
import type { PlanView } from "@/domain/plan";
import { joinWords } from "@/domain/text";
import { ChannelIcon } from "./channel-icon";

export function LaunchStep({ plan }: { plan: PlanView }) {
  return (
    <div className="grid gap-6 @4xl:grid-cols-[minmax(0,1fr)_20rem] @4xl:items-start">
      {/* Above the table where there is one column, beside it where there are two. */}
      <div className="@4xl:order-last">
        {plan.status === "launched" ? <LiveSummary plan={plan} /> : <LaunchPanel plan={plan} />}
      </div>
      <CampaignTable plan={plan} />
    </div>
  );
}

function CampaignTable({ plan }: { plan: PlanView }) {
  const live = plan.status === "launched";
  const campaigns = plan.options.filter((option) => option.selected);
  return (
    <section className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full min-w-xl text-left">
        <caption className="p-5 text-left font-display text-lg font-semibold">
          {live ? "What went live" : "What will go live"}
        </caption>
        <thead className="border-y border-line bg-canvas text-sm text-muted">
          <tr>
            <th className="px-5 py-2.5 font-medium">Campaign</th>
            {live && <th className="px-3 py-2.5 font-medium">Reference</th>}
            <th className="px-3 py-2.5 text-right font-medium">Budget</th>
            <th className="px-5 py-2.5 text-right font-medium whitespace-nowrap">Est. registrations</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {campaigns.map((option) => (
            <tr key={option.id} className="align-top">
              <td className="px-5 py-3.5">
                <span className="flex gap-3">
                  <ChannelIcon channel={option.channel} />
                  <span>
                    <span className="block font-semibold">{CHANNELS[option.channel].name}</span>
                    <span className="block text-sm text-muted">{option.audience}</span>
                  </span>
                </span>
              </td>
              {live && <td className="px-3 py-3.5 font-mono text-sm whitespace-nowrap">{option.campaignRef}</td>}
              <td className="px-3 py-3.5 text-right tabular-nums">{formatMoney(option.budget)}</td>
              <td className="px-5 py-3.5 text-right tabular-nums">
                {option.estimatedRegistrations.toLocaleString("en-US")}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t border-line font-semibold">
          <tr>
            <td className="px-5 py-3.5" colSpan={live ? 2 : 1}>
              {formatCount(campaigns.length, "campaign")}
            </td>
            <td className="px-3 py-3.5 text-right tabular-nums">{formatMoney(plan.totals.budget)}</td>
            <td className="px-5 py-3.5 text-right tabular-nums">
              {plan.totals.estimatedRegistrations.toLocaleString("en-US")}
            </td>
          </tr>
        </tfoot>
      </table>
      <p className="border-t border-line px-5 py-4 text-sm text-muted">
        Every campaign points to <span className="text-ink">{landingPageUrl(plan.brief)}</span>, which carries the registration
        form.
      </p>
    </section>
  );
}

function LaunchPanel({ plan }: { plan: PlanView }) {
  const { send, error } = usePlanRequest();
  const { launch } = plan.gates;
  const count = formatCount(plan.totals.selected, "campaign");
  return (
    <section aria-label="Launch" className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-lg">{launch.open ? "Ready to launch" : "Not ready yet"}</h2>
      {launch.open ? (
        <p className="mt-2 text-muted">Every draft is approved and passes the checks.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {launch.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex flex-col gap-3">
        <ConfirmButton
          variant="approve"
          className="w-full"
          disabled={!launch.open}
          title={`Launch ${count}?`}
          explanation={
            <>
              <p>
                {formatMoney(plan.totals.budget)} goes to{" "}
                {joinWords(plan.options.filter((option) => option.selected).map(({ channel }) => CHANNELS[channel].name))}.
              </p>
              <p className="mt-2">After this, the campaigns and drafts can’t be changed here.</p>
            </>
          }
          confirmLabel={`Launch ${count}`}
          cancelLabel="Not yet"
          onConfirm={() => send("POST", `/api/plans/${plan.id}/launch`, { revision: plan.revision, confirm: true })}
        >
          <Rocket aria-hidden className="size-4" />
          Launch {count}
        </ConfirmButton>
        {!launch.open && plan.status === "in_review" && (
          <Link
            href={`/plans/${plan.id}?step=drafts`}
            scroll={false}
            className={`${buttonStyle({ variant: "secondary" })} w-full`}
          >
            Go to the drafts
          </Link>
        )}
        <ErrorNotice error={error} />
      </div>
    </section>
  );
}

function LiveSummary({ plan }: { plan: PlanView }) {
  return (
    <section aria-label="Launch result" className="rounded-2xl bg-approve-soft p-5" role="status">
      <CircleCheck aria-hidden className="size-8 text-approve" />
      <h2 className="mt-3 text-xl">{formatCount(plan.totals.selected, "campaign")} live</h2>
      <p className="mt-2">
        Launched by {plan.launchedBy} on {formatTimestamp(plan.launchedAt!)}.
      </p>
      <p className="mt-2 text-sm">This launch is simulated. Nothing was sent to an ad platform and no money was spent.</p>
      <Link href={`/audit?planId=${plan.id}`} className={`${buttonStyle({ variant: "secondary", size: "sm" })} mt-4`}>
        See the full activity
      </Link>
    </section>
  );
}
