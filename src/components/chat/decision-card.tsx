import { CircleCheck } from "lucide-react";
import type { Proposal } from "@/chat/types";
import { Button } from "@/components/ui/button";

interface DecisionCardProps {
  proposal: Proposal;
  /** Only the latest card can be confirmed. */
  active: boolean;
  confirmed: boolean;
  busy: boolean;
  onConfirm: () => void;
}

/** What the chat wants to do, in full, with the button that lets it. */
export function DecisionCard({ proposal, active, confirmed, busy, onConfirm }: DecisionCardProps) {
  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-line bg-surface">
      <h3 className="px-4 pt-4 pb-3">{proposal.title}</h3>
      <dl className="divide-y divide-line border-y border-line text-sm">
        {proposal.details.map(({ label, value }, index) => (
          <div key={index} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 px-4 py-2">
            <dt className="text-muted">{label}</dt>
            <dd className="wrap-anywhere whitespace-pre-line">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="p-4">
        {confirmed ? (
          <p className="flex items-center gap-2 font-semibold text-approve-dark">
            <CircleCheck aria-hidden className="size-5" />
            Done
          </p>
        ) : active ? (
          <Button variant={proposal.tone} busy={busy} onClick={onConfirm} className="w-full">
            {proposal.confirmLabel}
          </Button>
        ) : (
          <p className="text-sm text-muted">Not confirmed</p>
        )}
      </div>
    </div>
  );
}
