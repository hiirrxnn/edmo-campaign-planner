import { Check, Lock } from "lucide-react";
import Link from "next/link";
import { formatCount } from "@/domain/money";
import type { PlanView } from "@/domain/plan";
import { countApproved } from "./plan-status";
import { canOpen, STEPS, type Step } from "./steps";

const NAMES: Record<Step, string> = { campaigns: "Campaigns", drafts: "Drafts", launch: "Launch" };

function describe(step: Step, plan: PlanView): { done: boolean; note: string } {
  const approved = plan.status !== "planning";
  const launched = plan.status === "launched";
  switch (step) {
    case "campaigns":
      return {
        done: approved,
        note: approved ? `${formatCount(plan.totals.selected, "campaign")} approved` : "Choose and approve",
      };
    case "drafts": {
      const count = countApproved(plan);
      return {
        done: approved && count === plan.assets.length,
        note: approved ? `${count} of ${plan.assets.length} approved` : "After the plan is approved",
      };
    }
    case "launch":
      return {
        done: launched,
        note: launched ? "Live" : plan.gates.launch.open ? "Ready to launch" : "After every draft is approved",
      };
  }
}

export function Stepper({ plan, shown }: { plan: PlanView; shown: Step }) {
  return (
    <nav aria-label="Steps" className="mt-6 mb-7">
      <ol className="grid grid-cols-3 gap-2 @md:gap-3">
        {STEPS.map((step, i) => {
          const { done, note } = describe(step, plan);
          const active = step === shown;
          const open = canOpen(step, plan);
          const content = (
            <>
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${done ? "bg-approve text-white" : active ? "bg-plum text-white" : "bg-lilac-deep text-plum"}`}
              >
                {done ? (
                  <Check aria-label="Done" className="size-4" />
                ) : open ? (
                  i + 1
                ) : (
                  <Lock aria-label="Locked" className="size-3.5" />
                )}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">{NAMES[step]}</span>
                <span className="hidden text-sm text-muted @2xl:block">{note}</span>
              </span>
            </>
          );
          const look = `flex h-full items-center gap-3 border-t-3 pt-3 @max-md:flex-col @max-md:items-start @max-md:gap-1.5 ${active ? "border-plum" : "border-line"}`;
          return (
            <li key={step}>
              {open ? (
                <Link
                  href={`/plans/${plan.id}?step=${step}`}
                  scroll={false}
                  aria-current={active ? "step" : undefined}
                  className={`${look} transition-colors hover:border-plum`}
                >
                  {content}
                </Link>
              ) : (
                <div className={`${look} text-muted`}>{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
