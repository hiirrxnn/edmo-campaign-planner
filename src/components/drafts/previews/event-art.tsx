import type { Brief } from "@/domain/brief";
import { formatDay, formatTime } from "@/domain/dates";
import { EVENT_TYPES, PROGRAMS } from "@/domain/university";
import { LinkedRings } from "./university-mark";

/** Stands in for the picture in an ad: the event as a poster, always built from the brief. */
export function EventArt({ brief, className = "aspect-[1.91]" }: { brief: Brief; className?: string }) {
  return (
    <div className={`@container relative overflow-hidden bg-plum text-white ${className}`}>
      <LinkedRings className="absolute -right-[18%] -bottom-[30%] w-[85%] text-white/12" />
      <div className="absolute inset-0 flex flex-col justify-between p-[6cqw] font-display">
        <p className="text-[4.5cqw] leading-tight font-semibold">{PROGRAMS[brief.programId].name}</p>
        <div>
          <p className="text-[15cqw] leading-none font-semibold">{formatDay(brief.date)}</p>
          <p className="mt-[2cqw] text-[4.5cqw]">
            {EVENT_TYPES[brief.eventType].label}, {formatTime(brief.time)}
          </p>
        </div>
      </div>
    </div>
  );
}
