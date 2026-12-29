import { formatDay } from "@/domain/dates";

/** A tear-off calendar page: the event's date is the first thing people look for. */
export function DateTile({ date }: { date: string }) {
  const [month, day] = formatDay(date).split(" ");
  return (
    <div
      aria-hidden
      className="w-13 shrink-0 overflow-hidden rounded-lg border border-plum bg-surface text-center font-display leading-none"
    >
      <div className="bg-plum py-1 text-xs font-semibold text-white">{month}</div>
      <div className="py-2 text-xl font-semibold text-plum">{day}</div>
    </div>
  );
}
