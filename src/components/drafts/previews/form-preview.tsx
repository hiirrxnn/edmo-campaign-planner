import { ChevronDown } from "lucide-react";
import type { FormContent, FormField } from "@/domain/assets";

/** A picture of the form. It is not a working form, so it is hidden from the keyboard. */
export function FormPreview({ content }: { content: FormContent }) {
  return (
    <div inert className="rounded-xl border border-line bg-white p-5">
      <p className="font-display text-lg leading-snug font-semibold wrap-anywhere">{content.heading}</p>
      <div className="mt-4 space-y-4 text-sm">
        {content.fields.map((field, index) => (
          <FieldPreview key={index} field={field} />
        ))}
      </div>
      <span className="mt-5 inline-block rounded-lg bg-plum px-4 py-2 font-semibold wrap-anywhere text-white">
        {content.submitLabel}
      </span>
    </div>
  );
}

function FieldPreview({ field }: { field: FormField }) {
  const label = (
    <span className="wrap-anywhere">
      {field.label}
      {field.required && <span className="text-danger"> *</span>}
    </span>
  );
  if (field.type === "email_consent") {
    return (
      <p className="flex gap-2.5">
        <span className="mt-0.5 size-4 shrink-0 rounded border border-field" />
        {label}
      </p>
    );
  }
  return (
    <div>
      <p className="mb-1 font-medium">{label}</p>
      <div className="flex h-9 items-center rounded-md border border-field px-3 text-muted">
        {field.type === "select" && (
          <>
            <span className="flex-1 truncate">{field.options[0] || "Choose one"}</span>
            <ChevronDown className="size-4" />
          </>
        )}
      </div>
    </div>
  );
}
