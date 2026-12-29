import { Field, inputStyle } from "@/components/ui/field";
import { copyFields, type AssetDraft, type CopyContent } from "@/domain/assets";
import { countCharacters, type CheckIssue } from "@/domain/checks";

interface CopyEditorProps {
  draft: Exclude<AssetDraft, { kind: "form" }>;
  issues: CheckIssue[];
  onChange: (content: CopyContent) => void;
}

/** The text fields of an ad or the landing page, each with its limit and what is wrong with it. */
export function CopyEditor({ draft, issues, onChange }: CopyEditorProps) {
  return (
    <div className="space-y-4">
      {copyFields(draft).map(({ key, label, limit, multiline }) => {
        const text = draft.content[key] ?? "";
        const problems = issues.filter((issue) => issue.field === key);
        const id = `copy-${key}`;
        const props = {
          id,
          value: text,
          "aria-invalid": problems.length > 0 ? true : undefined,
          "aria-describedby": `${id}-note`,
          className: inputStyle,
          onChange: (event: { target: { value: string } }) => onChange({ ...draft.content, [key]: event.target.value }),
        };
        return (
          <Field
            key={key}
            id={id}
            label={label}
            aside={<Counter length={countCharacters(text)} limit={limit} />}
            error={problems.map((problem) => problem.message).join(" ")}
          >
            {multiline ? <textarea {...props} rows={rowsFor(text, limit)} /> : <input {...props} type="text" />}
          </Field>
        );
      })}
    </div>
  );
}

const rowsFor = (text: string, limit: number) =>
  limit <= 200 ? 3 : Math.min(18, text.split("\n").reduce((rows, line) => rows + 1 + Math.floor(line.length / 48), 1));

function Counter({ length, limit }: { length: number; limit: number }) {
  return (
    <span className={`text-sm tabular-nums ${length > limit ? "font-bold text-danger" : "text-muted"}`}>
      <span className="sr-only">Characters used: </span>
      {length}/{limit}
    </span>
  );
}
