import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, inputStyle } from "@/components/ui/field";
import { consentField, EMAIL_FIELD, type FormContent, type FormField, type FormFieldType } from "@/domain/assets";
import type { CheckIssue } from "@/domain/checks";
import { PROGRAMS, type ProgramId } from "@/domain/university";

const TYPE_NAMES: Record<FormFieldType, string> = {
  text: "Text answer",
  email: "Email address",
  select: "List of choices",
  email_consent: "Email consent tick box",
};

interface FormEditorProps {
  content: FormContent;
  issues: CheckIssue[];
  programId: ProgramId;
  onChange: (content: FormContent) => void;
}

export function FormEditor({ content, issues, programId, onChange }: FormEditorProps) {
  const { fields } = content;
  const messageFor = (field: string) =>
    issues
      .filter((issue) => issue.field === field)
      .map((issue) => issue.message)
      .join(" ");
  const setFields = (next: FormField[]) => onChange({ ...content, fields: next });
  const missing = (type: FormFieldType) => !fields.some((field) => field.type === type);

  const additions: { label: string; field: FormField }[] = [
    { label: "Question", field: { type: "text", label: "", required: false, options: [] } },
    { label: "List of choices", field: { type: "select", label: "", required: false, options: ["", ""] } },
    ...(missing("email") ? [{ label: "Email address", field: EMAIL_FIELD }] : []),
    ...(missing("email_consent") ? [{ label: "Email consent", field: consentField(PROGRAMS[programId].name) }] : []),
  ];

  return (
    <div className="space-y-4">
      <Field id="form-heading" label="Heading" error={messageFor("heading")}>
        <input
          id="form-heading"
          type="text"
          value={content.heading}
          className={inputStyle}
          onChange={(event) => onChange({ ...content, heading: event.target.value })}
        />
      </Field>

      <ol className="space-y-3">
        {fields.map((field, index) => (
          <li key={index} className="rounded-lg border border-line bg-canvas p-3">
            <FormFieldEditor
              id={`form-field-${index}`}
              field={field}
              error={messageFor(`fields.${index}.label`)}
              choicesError={messageFor(`fields.${index}.options`)}
              onChange={(next) => setFields(fields.with(index, next))}
              onRemove={() => setFields(fields.toSpliced(index, 1))}
            />
          </li>
        ))}
      </ol>
      {messageFor("fields") && <p className="text-sm font-medium text-danger">{messageFor("fields")}</p>}

      <div className="flex flex-wrap gap-2">
        {additions.map(({ label, field }) => (
          <Button key={label} size="sm" onClick={() => setFields([...fields, field])}>
            <Plus aria-hidden className="size-4" />
            {label}
          </Button>
        ))}
      </div>

      <Field id="form-submit" label="Submit button" error={messageFor("submitLabel")}>
        <input
          id="form-submit"
          type="text"
          value={content.submitLabel}
          className={inputStyle}
          onChange={(event) => onChange({ ...content, submitLabel: event.target.value })}
        />
      </Field>
    </div>
  );
}

interface FormFieldEditorProps {
  id: string;
  field: FormField;
  error: string;
  choicesError: string;
  onChange: (field: FormField) => void;
  onRemove: () => void;
}

function FormFieldEditor({ id, field, error, choicesError, onChange, onRemove }: FormFieldEditorProps) {
  return (
    <>
      <Field
        id={id}
        label={TYPE_NAMES[field.type]}
        error={error}
        aside={
          <span className="flex items-center gap-3 text-sm">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={field.required}
                className="size-4 accent-plum"
                onChange={(event) => onChange({ ...field, required: event.target.checked })}
              />
              Required
            </label>
            <button
              type="button"
              aria-label={`Remove “${field.label || TYPE_NAMES[field.type]}”`}
              onClick={onRemove}
              className="rounded p-1 text-muted hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 aria-hidden className="size-4" />
            </button>
          </span>
        }
      >
        {field.type === "email_consent" ? (
          <textarea
            id={id}
            rows={3}
            value={field.label}
            className={inputStyle}
            onChange={(event) => onChange({ ...field, label: event.target.value })}
          />
        ) : (
          <input
            id={id}
            type="text"
            value={field.label}
            placeholder="What do you want to ask?"
            className={inputStyle}
            onChange={(event) => onChange({ ...field, label: event.target.value })}
          />
        )}
      </Field>
      {field.type === "select" && (
        <Field id={`${id}-options`} label="Choices, one per line" error={choicesError} className="mt-3">
          <textarea
            id={`${id}-options`}
            rows={Math.max(3, field.options.length)}
            value={field.options.join("\n")}
            className={inputStyle}
            onChange={(event) => onChange({ ...field, options: event.target.value.split("\n") })}
          />
        </Field>
      )}
    </>
  );
}
