import { useState } from "react";
import { inputStyle } from "@/components/ui/field";
import { CHANNELS, estimateRegistrations } from "@/domain/channels";
import { formatMoney } from "@/domain/money";
import type { PlanView } from "@/domain/plan";
import { ChannelIcon } from "./channel-icon";

type Option = PlanView["options"][number];

interface CampaignOptionCardProps {
  option: Option;
  locked: boolean;
  onChange: (change: { selected?: boolean; budget?: number }) => void;
}

export function CampaignOptionCard({ option, locked, onChange }: CampaignOptionCardProps) {
  const { name, costBasis } = CHANNELS[option.channel];
  const [typed, setTyped] = useState(String(option.budget));
  const [saved, setSaved] = useState(option.budget);
  // A budget changed elsewhere (by "Spread it", the chat or a colleague) replaces what is in the box.
  if (saved !== option.budget) {
    setSaved(option.budget);
    setTyped(String(option.budget));
  }
  const budget = Number(typed);
  // Shows the effect of a budget while it is being typed. Leaving the box saves it.
  const estimate = Number.isFinite(budget) ? estimateRegistrations(budget, option.costPerRegistration) : 0;

  function saveBudget() {
    if (typed.trim() === "") setTyped(String(option.budget));
    else if (budget !== option.budget) onChange({ budget });
  }

  return (
    <li
      className={`rounded-xl border bg-surface p-4 transition-colors sm:p-5 ${option.selected ? "border-line" : "border-dashed border-line bg-transparent"}`}
    >
      <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
        <div className={`min-w-60 flex-1 ${option.selected ? "" : "text-muted"}`}>
          <label className="flex items-center gap-3 font-display text-base font-semibold">
            <input
              type="checkbox"
              checked={option.selected}
              disabled={locked}
              onChange={(event) => onChange({ selected: event.target.checked })}
              className="size-5 shrink-0 accent-plum"
            />
            <ChannelIcon channel={option.channel} />
            {name}
          </label>
          <p className="mt-2.5">{option.audience}</p>
          <p className="mt-1.5 text-sm text-muted">{option.reason}</p>
        </div>

        <div className="flex w-full items-start justify-between gap-6 sm:w-auto">
          <div>
            <label htmlFor={`budget-${option.id}`} className="mb-1 block text-sm text-muted">
              Budget
            </label>
            {locked ? (
              <p className="py-1.5 font-semibold tabular-nums">{formatMoney(option.budget)}</p>
            ) : (
              <div className="relative w-28">
                <span aria-hidden className="absolute inset-y-0 left-3 flex items-center text-muted">
                  $
                </span>
                <input
                  id={`budget-${option.id}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={10}
                  value={typed}
                  aria-label={`${name} budget in dollars`}
                  onChange={(event) => setTyped(event.target.value)}
                  onBlur={saveBudget}
                  onKeyDown={(event) => event.key === "Enter" && saveBudget()}
                  className={`${inputStyle} pl-6 tabular-nums`}
                />
              </div>
            )}
          </div>
          <div className="w-40 text-right">
            <p className="text-sm text-muted">Est. registrations</p>
            <p className={`font-display text-2xl font-semibold ${option.selected ? "" : "text-muted"}`}>
              {estimate.toLocaleString("en-US")}
            </p>
            <p className="text-sm text-muted">
              {formatMoney(option.costPerRegistration)} each ({costBasis})
            </p>
          </div>
        </div>
      </div>
    </li>
  );
}
