import { Check } from "lucide-react";
import { formatMoment } from "@/domain/dates";
import { landingPageUrl } from "@/domain/links";
import { EVENT_TYPES, UNIVERSITY } from "@/domain/university";
import type { CopyPreviewProps } from "./asset-preview";
import { LinkedRings } from "./university-mark";

export function LandingPagePreview({ content, brief }: CopyPreviewProps) {
  const takeaways = [content.takeaway1, content.takeaway2, content.takeaway3].filter(Boolean);
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-white">
      <div className="border-b border-line bg-canvas px-3 py-2">
        <p className="truncate rounded-md bg-white px-3 py-1 text-xs text-muted">{landingPageUrl(brief)}</p>
      </div>
      <div className="relative overflow-hidden bg-plum p-5 text-white">
        <LinkedRings className="absolute -right-10 -bottom-8 w-56 text-white/12" />
        <p className="flex items-center gap-2 text-sm font-semibold">
          <LinkedRings className="w-7" />
          {UNIVERSITY.name}
        </p>
        <p className="mt-6 font-display text-2xl leading-tight font-semibold wrap-anywhere">{content.headline}</p>
        <p className="mt-2 wrap-anywhere">{content.subheadline}</p>
        <span className="mt-5 inline-block rounded-lg bg-white px-4 py-2 font-semibold wrap-anywhere text-plum">
          {content.cta}
        </span>
      </div>
      <div className="space-y-4 p-5 text-sm leading-relaxed">
        <p className="wrap-anywhere">{content.body}</p>
        <div>
          <p className="font-semibold">What we’ll cover</p>
          <ul className="mt-2 space-y-1.5">
            {takeaways.map((takeaway, i) => (
              <li key={i} className="flex gap-2 wrap-anywhere">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-approve" />
                {takeaway}
              </li>
            ))}
          </ul>
        </div>
        <p>
          <span className="font-semibold">When: </span>
          {formatMoment(brief)}, {EVENT_TYPES[brief.eventType].online ? "online" : "on campus"}
        </p>
        <p className="border-t border-line pt-3 text-xs wrap-anywhere text-muted">{content.disclaimer}</p>
      </div>
    </div>
  );
}
