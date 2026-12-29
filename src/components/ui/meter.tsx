interface MeterProps {
  label: string;
  value: number;
  target: number;
  /** Names the target on the bar, for example "Goal 100". */
  targetLabel: string;
  /** Going past the target is good for registrations and bad for a budget. */
  over: "good" | "bad";
  valueText: string;
}

/**
 * Progress towards a target that can be passed. The bar's full width is the
 * larger of the two, so the target mark moves left once it has been passed.
 */
export function Meter({ label, value, target, targetLabel, over, valueText }: MeterProps) {
  const scale = Math.max(value, target, 1);
  const filled = (value / scale) * 100;
  const mark = (target / scale) * 100;
  const passed = value > target;
  const danger = passed && over === "bad";
  return (
    <div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={scale}
        aria-valuenow={value}
        aria-valuetext={valueText}
        className={`relative h-2.5 rounded-full ${danger ? "bg-danger-soft" : "bg-lilac-deep"}`}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${danger ? "bg-danger" : "bg-plum"}`}
          style={{ width: `${filled}%` }}
        />
        {passed && (
          <div
            className="absolute -top-1 -bottom-1 w-0.5 bg-ink ring-2 ring-surface"
            style={{ left: `calc(${mark}% - 1px)` }}
          />
        )}
      </div>
      <div className="relative mt-1.5 h-5 text-sm text-muted">
        <span
          className="absolute whitespace-nowrap"
          style={mark > 50 ? { right: `${100 - mark}%` } : { left: `${mark}%` }}
        >
          {targetLabel}
        </span>
      </div>
    </div>
  );
}
