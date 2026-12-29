"use client";

import { Pencil, ScrollText } from "lucide-react";
import Link from "next/link";
import { usePlan } from "@/client/use-plan";
import { DraftsStep } from "@/components/drafts/drafts-step";
import { buttonStyle } from "@/components/ui/button";
import { DateTile } from "@/components/ui/date-tile";
import { formatFullDate, formatTime } from "@/domain/dates";
import type { PlanView } from "@/domain/plan";
import { AUDIENCES, EVENT_TYPES, PROGRAMS } from "@/domain/university";
import { CampaignsStep } from "./campaigns-step";
import { LaunchStep } from "./launch-step";
import { Stepper } from "./stepper";
import { canOpen, currentStep, type Step } from "./steps";

/** One plan, from choosing campaigns to launch. Opens on the step that needs attention unless the URL names one. */
export function PlanWorkspace({ initial, step }: { initial: PlanView; step?: Step }) {
  const plan = usePlan(initial);
  const { brief } = plan;
  const shown = step && canOpen(step, plan) ? step : currentStep(plan);

  return (
    <>
      <div className="flex flex-wrap items-start gap-x-5 gap-y-4">
        <DateTile date={brief.date} />
        <div className="min-w-60 flex-1">
          <h1 className="text-2xl">{brief.title}</h1>
          <p className="mt-1 text-muted">
            {EVENT_TYPES[brief.eventType].label} for the {PROGRAMS[brief.programId].name}, {formatFullDate(brief.date)} at{" "}
            {formatTime(brief.time)}. For {AUDIENCES[brief.audience].plural}.
          </p>
        </div>
        <div className="-mx-3 flex gap-1">
          {plan.status === "planning" && (
            <Link href={`/plans/${plan.id}/brief`} className={buttonStyle({ variant: "quiet", size: "sm" })}>
              <Pencil aria-hidden className="size-4" />
              Edit brief
            </Link>
          )}
          <Link href={`/audit?planId=${plan.id}`} className={buttonStyle({ variant: "quiet", size: "sm" })}>
            <ScrollText aria-hidden className="size-4" />
            Activity
          </Link>
        </div>
      </div>

      <Stepper plan={plan} shown={shown} />

      {shown === "campaigns" && <CampaignsStep plan={plan} />}
      {shown === "drafts" && <DraftsStep plan={plan} />}
      {shown === "launch" && <LaunchStep plan={plan} />}
    </>
  );
}
