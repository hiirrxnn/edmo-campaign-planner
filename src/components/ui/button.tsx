import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";

const VARIANTS = {
  primary: "bg-plum text-white hover:bg-plum-dark",
  approve: "bg-approve text-white hover:bg-approve-dark",
  secondary: "border border-field bg-surface text-ink hover:border-plum hover:text-plum",
  quiet: "text-plum hover:bg-lilac",
};

const SIZES = {
  md: "h-10 px-4 text-[0.9375rem]",
  sm: "h-8 px-3 text-sm",
};

interface ButtonLook {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
}

/** The button's look as class names, so links can share it. */
export function buttonStyle({ variant = "secondary", size = "md" }: ButtonLook = {}): string {
  return `inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:border-transparent disabled:bg-line disabled:text-muted ${VARIANTS[variant]} ${SIZES[size]}`;
}

type ButtonProps = ComponentProps<"button"> & ButtonLook & { busy?: boolean };

export function Button({ variant, size, busy = false, disabled, className = "", children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || busy}
      aria-busy={busy}
      className={`${buttonStyle({ variant, size })} ${className}`}
      {...props}
    >
      {busy && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
      {children}
    </button>
  );
}
