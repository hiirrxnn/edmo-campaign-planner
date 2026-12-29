export function Avatar({ name, className = "" }: { name: string; className?: string }) {
  const initials = name
    .split(" ")
    .map((word) => word[0])
    .join("");
  return (
    <span
      aria-hidden
      className={`flex size-10 shrink-0 items-center justify-center rounded-full bg-lilac-deep text-sm font-bold text-plum ${className}`}
    >
      {initials}
    </span>
  );
}
