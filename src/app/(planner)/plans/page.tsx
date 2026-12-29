import type { Metadata } from "next";
import { PlanList } from "@/components/plan/plan-list";
import { requirePlannerPage } from "@/server/page-access";
import { listPlans } from "@/server/plans";

export const metadata: Metadata = { title: "Plans" };

export default async function PlansPage() {
  const user = await requirePlannerPage();
  return <PlanList initial={await listPlans(user)} />;
}
