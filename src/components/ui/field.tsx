import type { ReactNode } from "react";

export const inputStyle =
  "w-full rounded-lg border border-field bg-surface px-3 py-2 text-ink placeholder:text-muted hover:border-plum aria-invalid:border-danger disabled:border-line disabled:bg-canvas disabled:text-muted";

interface FieldProps {
  /** The id of the input this describes. */
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  /** Shown at the end of the label row, for example a character counter. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A labelled input. Point the input's aria-describedby at `${id}-note` to have the hint or error read out. */
export function Field({ id, label, hint, error, aside, className = "", children }: FieldProps) {
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {(error || hint) && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? "font-medium text-danger" : "text-muted"}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
}
