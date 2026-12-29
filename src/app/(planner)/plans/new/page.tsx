import type { Metadata } from "next";
import { EMPTY_BRIEF, exampleBrief } from "@/components/brief/brief-draft";
import { BriefForm } from "@/components/brief/brief-form";
import { addDays, campusToday } from "@/domain/dates";
import { requirePlannerPage } from "@/server/page-access";

export const metadata: Metadata = { title: "New plan" };

export default async function NewPlanPage() {
  await requirePlannerPage();
  const now = new Date();
  const today = campusToday(now);
  return (
    <>
      <h1 className="text-2xl">Plan a new event</h1>
      <p className="mt-2 mb-6 text-muted">The brief decides which campaigns the planner recommends. You can change it later.</p>
      <BriefForm
        initial={EMPTY_BRIEF}
        example={exampleBrief(addDays(today, 16))}
        now={now.toISOString()}
        today={today}
      />
    </>
  );
}
