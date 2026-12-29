import { PlannerShell } from "@/components/shell/planner-shell";
import { requirePlannerPage } from "@/server/page-access";

// Each page also calls requirePlannerPage(), because a layout does not run again on every navigation.
export default async function PlannerLayout({ children }: LayoutProps<"/">) {
  const user = await requirePlannerPage();
  return <PlannerShell user={user}>{children}</PlannerShell>;
}
