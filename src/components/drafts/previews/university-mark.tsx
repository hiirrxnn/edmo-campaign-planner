/** Connected University's (fictional) mark: two linked rings. */
export function LinkedRings({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 24" fill="none" stroke="currentColor" strokeWidth="3.5" aria-hidden className={className}>
      <circle cx="14" cy="12" r="9.5" />
      <circle cx="26" cy="12" r="9.5" />
    </svg>
  );
}

export function UniversityAvatar({ className = "size-10" }: { className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-plum text-white ${className}`}>
      <LinkedRings className="w-3/5" />
    </span>
  );
}
