import type { Metadata } from "next";
import { PlanWorkspace } from "@/components/plan/plan-workspace";
import { isStep } from "@/components/plan/steps";
import { requirePlannerPage } from "@/server/page-access";
import { loadPlanPage } from "./load-plan-page";

type Props = PageProps<"/plans/[planId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const plan = await loadPlanPage(await requirePlannerPage(), (await params).planId);
  return { title: plan.brief.title };
}

export default async function PlanPage({ params, searchParams }: Props) {
  const user = await requirePlannerPage();
  const plan = await loadPlanPage(user, (await params).planId);
  const { step } = await searchParams;
  return <PlanWorkspace initial={plan} step={isStep(step) ? step : undefined} />;
}
