import { CircleCheck, FileText, LayoutList } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { PlanView } from "@/domain/plan";

export const countApproved = (plan: PlanView) => plan.assets.filter((asset) => asset.status === "approved").length;

export function PlanStatusBadge({ plan }: { plan: PlanView }) {
  if (plan.status === "launched") {
    return (
      <Badge tone="approve" icon={CircleCheck}>
        Live
      </Badge>
    );
  }
  if (plan.status === "in_review") {
    return (
      <Badge tone="plum" icon={FileText}>
        {countApproved(plan)} of {plan.assets.length} drafts approved
      </Badge>
    );
  }
  return <Badge icon={LayoutList}>Choosing campaigns</Badge>;
}
