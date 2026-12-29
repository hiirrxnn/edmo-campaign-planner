"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import useSWR from "swr";
import { get } from "@/client/api";
import { ChatInput } from "@/components/chat/chat-input";
import { buttonStyle } from "@/components/ui/button";
import { DateTile } from "@/components/ui/date-tile";
import { formatCount, formatMoney } from "@/domain/money";
import type { PlanView } from "@/domain/plan";
import { EVENT_TYPES, PROGRAMS } from "@/domain/university";
import { PlanStatusBadge } from "./plan-status";

export function PlanList({ initial }: { initial: PlanView[] }) {
  const { data: plans = initial } = useSWR<PlanView[]>("/api/plans", get, { fallbackData: initial });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl">Plans</h1>
        <Link href="/plans/new" className={buttonStyle({ variant: "primary" })}>
          <Plus aria-hidden className="size-4" />
          New plan
        </Link>
      </div>

      <section className="mt-6 rounded-2xl bg-lilac p-5 sm:p-6">
        <h2 className="mb-3 text-lg">What are you promoting next?</h2>
        <ChatInput placeholder="Plan a webinar for the Online MBA on Jan 14 with $4,000" />
      </section>

      {plans.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-field px-6 py-16 text-center">
          <h2 className="text-lg">No plans yet</h2>
          <p className="mx-auto mt-2 max-w-md text-muted">
            Describe an event above, or choose New plan to fill in the brief yourself. The planner recommends the campaigns.
          </p>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {plans.map((plan) => (
            <PlanRow key={plan.id} plan={plan} />
          ))}
        </ul>
      )}
    </>
  );
}

function PlanRow({ plan }: { plan: PlanView }) {
  const { brief, totals } = plan;
  return (
    <li>
      <Link
        href={`/plans/${plan.id}`}
        className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-5 gap-y-3 p-4 -outline-offset-2 transition-colors hover:bg-canvas sm:px-5 @4xl:grid-cols-[auto_minmax(0,1fr)_auto_13rem]"
      >
        <DateTile date={brief.date} />
        <span>
          <span className="block font-display font-semibold">{brief.title}</span>
          <span className="mt-1 block text-sm text-muted">
            {EVENT_TYPES[brief.eventType].label} for the {PROGRAMS[brief.programId].name}
          </span>
        </span>
        <span className="col-start-2 text-sm text-muted tabular-nums @4xl:col-start-auto">
          <span className="block">
            <strong className="text-ink">{totals.estimatedRegistrations.toLocaleString("en-US")}</strong> estimated of{" "}
            {formatCount(brief.registrationGoal, "registration")}
          </span>
          <span className="mt-1 block">
            {formatMoney(totals.budget)} in {formatCount(totals.selected, "campaign")}
          </span>
        </span>
        <span className="col-start-2 flex @4xl:col-start-auto @4xl:justify-end">
          <PlanStatusBadge plan={plan} />
        </span>
      </Link>
    </li>
  );
}
