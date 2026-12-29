import Link from "next/link";
import { useState } from "react";
import { useChat } from "@/components/chat/chat-context";
import { buttonStyle } from "@/components/ui/button";
import type { AssetContent } from "@/domain/assets";
import { formatCount } from "@/domain/money";
import { nextToReview, type PlanView } from "@/domain/plan";
import { AssetEditor } from "./asset-editor";
import { AssetList } from "./asset-list";

export type AssetView = PlanView["assets"][number];

/** Identifies one version of one draft, so edits made to an older version are never shown on a newer one. */
const versionKey = (asset: AssetView) => `${asset.id}:${asset.version}`;

export function DraftsStep({ plan }: { plan: PlanView }) {
  const { draftId, openDraft } = useChat();
  // Unsaved text is kept here, so looking at another draft doesn't lose it.
  const [unsaved, setUnsaved] = useState<Record<string, AssetContent | undefined>>({});

  const waiting = plan.assets.filter((asset) => asset.status !== "approved");
  const asset = plan.assets.find(({ id }) => id === draftId) ?? waiting[0] ?? plan.assets[0]!;
  const editing = (content?: AssetContent) => setUnsaved({ ...unsaved, [versionKey(asset)]: content });


  return (
    <>
      {plan.status === "in_review" && waiting.length === 0 && (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-approve-soft p-4">
          <p className="font-semibold">All {formatCount(plan.assets.length, "draft")} are approved.</p>
          <Link href={`/plans/${plan.id}?step=launch`} scroll={false} className={buttonStyle({ variant: "approve" })}>
            Review and launch
          </Link>
        </div>
      )}
      <div className="grid gap-5 @3xl:grid-cols-[14rem_minmax(0,1fr)] @3xl:items-start">
        <AssetList
          assets={plan.assets}
          selected={asset}
          hasUnsavedText={(other) => unsaved[versionKey(other)] !== undefined}
          onSelect={(other) => openDraft(other.id)}
        />
        <AssetEditor
          key={asset.id}
          plan={plan}
          asset={asset}
          unsaved={unsaved[versionKey(asset)]}
          onEdit={editing}
          onDiscard={() => editing(undefined)}
          onApproved={(updated) => openDraft((nextToReview(updated, asset.id) ?? asset).id)}
        />
      </div>
    </>
  );
}
