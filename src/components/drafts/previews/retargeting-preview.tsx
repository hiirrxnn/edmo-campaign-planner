import { EVENT_TYPES, UNIVERSITY } from "@/domain/university";
import type { CopyPreviewProps } from "./asset-preview";
import { EventArt } from "./event-art";
import { UniversityAvatar } from "./university-mark";

/** A display ad is resized to fit each site, so this shows a square and a wide version. */
export function RetargetingPreview({ content, brief }: CopyPreviewProps) {
  const action = (
    <span className="rounded bg-plum px-3 py-1.5 text-sm font-semibold text-white">
      {EVENT_TYPES[brief.eventType].callToAction}
    </span>
  );
  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-72 overflow-hidden rounded-lg border border-line bg-white">
        <EventArt brief={brief} />
        <div className="p-4">
          <p className="font-display text-lg leading-snug font-semibold wrap-anywhere">{content.headline}</p>
          <p className="mt-1.5 mb-4 text-sm wrap-anywhere text-muted">{content.description}</p>
          {action}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-white p-3">
        <UniversityAvatar className="size-9" />
        <p className="min-w-40 flex-1 text-sm leading-snug font-semibold wrap-anywhere">{content.longHeadline}</p>
        {action}
      </div>
      <p className="text-center text-sm text-muted">Shown by {UNIVERSITY.name} on other websites</p>
    </div>
  );
}
