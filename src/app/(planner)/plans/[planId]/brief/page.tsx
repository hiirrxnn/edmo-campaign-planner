import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { draftFrom } from "@/components/brief/brief-draft";
import { BriefForm } from "@/components/brief/brief-form";
import { campusToday } from "@/domain/dates";
import { requirePlannerPage } from "@/server/page-access";
import { loadPlanPage } from "../load-plan-page";

export const metadata: Metadata = { title: "Edit brief" };

export default async function EditBriefPage({ params }: PageProps<"/plans/[planId]/brief">) {
  const user = await requirePlannerPage();
  const plan = await loadPlanPage(user, (await params).planId);
  if (plan.status !== "planning") redirect(`/plans/${plan.id}`);

  const now = new Date();
  return (
    <>
      <h1 className="text-2xl">Edit the brief</h1>
      <p className="mt-2 mb-6 text-muted">
        Saving a change recommends new campaigns, so budgets you’ve adjusted will be replaced.
      </p>
      <BriefForm initial={draftFrom(plan.brief)} planId={plan.id} now={now.toISOString()} today={campusToday(now)} />
    </>
  );
}
