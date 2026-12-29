import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const TONES = {
  neutral: "bg-canvas text-muted ring-1 ring-line",
  plum: "bg-lilac text-plum",
  approve: "bg-approve-soft text-approve-dark",
  danger: "bg-danger-soft text-danger",
  warn: "bg-warn-soft text-warn",
};

export type Tone = keyof typeof TONES;

export function Badge({ tone = "neutral", icon: Icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.8125rem] font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      {Icon && <Icon aria-hidden className="size-3.5" />}
      {children}
    </span>
  );
}
