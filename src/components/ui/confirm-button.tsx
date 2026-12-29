"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "./button";

interface ConfirmButtonProps {
  children: ReactNode;
  variant?: "primary" | "approve" | "secondary";
  size?: "md" | "sm";
  disabled?: boolean;
  className?: string;
  title: string;
  /** What will happen, shown in the dialog. */
  explanation: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => Promise<unknown>;
}

/** A button that explains what is about to happen and asks once more before doing it. */
export function ConfirmButton(props: ConfirmButtonProps) {
  const { children, variant = "secondary", size, disabled, className } = props;
  const { title, explanation, confirmLabel, cancelLabel, onConfirm } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    await onConfirm();
    setBusy(false);
    dialog.current?.close();
  }

  return (
    <>
      <Button
        variant={variant}
        size={size}
        disabled={disabled}
        className={className}
        onClick={() => dialog.current?.showModal()}
      >
        {children}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl bg-surface p-6 text-ink shadow-2xl backdrop:bg-ink/50"
      >
        <h2 id={titleId} className="text-xl">
          {title}
        </h2>
        <div className="mt-3 text-muted">{explanation}</div>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button disabled={busy} onClick={() => dialog.current?.close()}>
            {cancelLabel}
          </Button>
          <Button variant={variant === "secondary" ? "primary" : variant} busy={busy} onClick={confirm}>
            {confirmLabel}
          </Button>
        </div>
      </dialog>
    </>
  );
}
