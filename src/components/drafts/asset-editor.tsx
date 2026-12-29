import { CircleAlert, CircleCheck, RefreshCw } from "lucide-react";
import { usePlanRequest } from "@/client/use-plan";
import { Button } from "@/components/ui/button";
import { ErrorNotice } from "@/components/ui/error-notice";
import type { AssetContent, AssetDraft } from "@/domain/assets";
import { checkAsset } from "@/domain/checks";
import { formatTimestamp } from "@/domain/dates";
import { formatCount } from "@/domain/money";
import type { PlanView } from "@/domain/plan";
import { sentenceCase } from "@/domain/text";
import { CopyEditor } from "./copy-editor";
import type { AssetView } from "./drafts-step";
import { FormEditor } from "./form-editor";
import { AssetPreview } from "./previews/asset-preview";

const WRITERS: Record<AssetView["writtenBy"], string> = {
  template: "written from a template",
  llm: "written by AI",
  person: "edited by hand",
};

interface AssetEditorProps {
  plan: PlanView;
  asset: AssetView;
  unsaved: AssetContent | undefined;
  onEdit: (content: AssetContent) => void;
  onDiscard: () => void;
  onApproved: (updated: PlanView) => void;
}

/** One draft: how it will look, the text to edit, and the buttons to approve or regenerate it. */
export function AssetEditor({ plan, asset, unsaved, onEdit, onDiscard, onApproved }: AssetEditorProps) {
  const { send, pending, error, clearError } = usePlanRequest();
  const url = `/api/plans/${plan.id}/assets/${asset.id}`;
  const draft = { ...asset, content: unsaved ?? asset.content } as AssetDraft;
  // The same checks the server runs, so problems show while typing.
  const issues = checkAsset(draft);
  const locked = plan.status === "launched";

  async function save() {
    if (await send("PATCH", url, { version: asset.version, content: draft.content })) onDiscard();
  }
  async function approve() {
    const updated = await send("POST", `${url}/approve`, { version: asset.version });
    if (updated) onApproved(updated);
  }

  return (
    <section aria-label={sentenceCase(asset.name)} className="@container rounded-2xl border border-line bg-surface">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line px-5 py-4">
        <h2 className="text-lg">{sentenceCase(asset.name)}</h2>
        <p className="text-sm text-muted">
          Version {asset.version}, {WRITERS[asset.writtenBy]}
        </p>
      </header>

      <div className="grid gap-6 p-5 @2xl:grid-cols-2 @2xl:items-start">
        <div className="@2xl:sticky @2xl:top-6">
          <h3 className="mb-2 text-sm text-muted">Preview</h3>
          <AssetPreview draft={draft} brief={plan.brief} />
        </div>
        <fieldset disabled={locked || pending} className="min-w-0">
          <legend className="mb-2 font-display text-sm font-semibold text-muted">Text</legend>
          {draft.kind === "form" ? (
            <FormEditor content={draft.content} issues={issues} programId={plan.brief.programId} onChange={onEdit} />
          ) : (
            <CopyEditor draft={draft} issues={issues} onChange={onEdit} />
          )}
        </fieldset>
      </div>

      {!locked && (
        <footer className="sticky bottom-0 rounded-b-2xl border-t border-line bg-surface px-5 py-4">
          <ErrorNotice error={error} className="mb-3" />
          <div className="flex flex-wrap items-center gap-3">
            {unsaved ? (
              <>
                <Button variant="primary" busy={pending} onClick={save}>
                  Save changes
                </Button>
                <Button
                  variant="quiet"
                  disabled={pending}
                  onClick={() => {
                    clearError();
                    onDiscard();
                  }}
                >
                  Discard
                </Button>
              </>
            ) : (
              <>
                {asset.status !== "approved" && (
                  <Button variant="approve" busy={pending} disabled={issues.length > 0} onClick={approve}>
                    Approve
                  </Button>
                )}
                <Button
                  disabled={pending}
                  onClick={() => send("POST", `${url}/regenerate`, { version: asset.version })}
                >
                  <RefreshCw aria-hidden className="size-4" />
                  Regenerate
                </Button>
              </>
            )}
            <ReviewStatus asset={asset} problems={issues.length} unsaved={unsaved !== undefined} />
          </div>
        </footer>
      )}
    </section>
  );
}

function ReviewStatus({ asset, problems, unsaved }: { asset: AssetView; problems: number; unsaved: boolean }) {
  if (problems > 0) {
    return (
      <p role="status" className="flex items-center gap-1.5 text-sm font-medium text-danger">
        <CircleAlert aria-hidden className="size-4 shrink-0" />
        Fix {formatCount(problems, "problem")} before this can be approved.
      </p>
    );
  }
  if (asset.status !== "approved") return null;
  if (unsaved) return <p className="text-sm text-warn">Saving takes back the approval.</p>;
  return (
    <p className="flex items-center gap-1.5 text-sm text-approve-dark">
      <CircleCheck aria-hidden className="size-4 shrink-0" />
      Approved by {asset.approvedBy} on {formatTimestamp(asset.approvedAt!)}. Editing or regenerating takes that back.
    </p>
  );
}
