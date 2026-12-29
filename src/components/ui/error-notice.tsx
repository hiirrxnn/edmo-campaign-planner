import { CircleAlert } from "lucide-react";
import type { ErrorBody } from "@/server/http";

/** Shows why a request failed, next to the button that sent it. */
export function ErrorNotice({ error, className = "" }: { error: ErrorBody | null; className?: string }) {
  if (!error) return null;
  return (
    <div role="alert" className={`flex gap-2.5 rounded-lg bg-danger-soft p-3 text-sm text-danger ${className}`}>
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div>
        <p className="font-semibold">{error.message}</p>
        {error.reasons.length > 0 && (
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {error.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
