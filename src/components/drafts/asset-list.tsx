import { AppWindow, CircleAlert, CircleCheck, CircleDashed, TextCursorInput } from "lucide-react";
import { ChannelIcon } from "@/components/plan/channel-icon";
import { formatCount } from "@/domain/money";
import { sentenceCase } from "@/domain/text";
import type { AssetView } from "./drafts-step";

interface AssetListProps {
  assets: AssetView[];
  selected: AssetView;
  hasUnsavedText: (asset: AssetView) => boolean;
  onSelect: (asset: AssetView) => void;
}

export function AssetList({ assets, selected, hasUnsavedText, onSelect }: AssetListProps) {
  return (
    <nav aria-label="Drafts" className="@max-3xl:-mx-1 @max-3xl:overflow-x-auto @3xl:sticky @3xl:top-6">
      <ul className="flex gap-1.5 p-1 @3xl:flex-col">
        {assets.map((asset) => {
          const current = asset.id === selected.id;
          return (
            <li key={asset.id} className="shrink-0">
              <button
                type="button"
                aria-current={current}
                onClick={() => onSelect(asset)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${current ? "bg-lilac text-plum" : "hover:bg-lilac/50"}`}
              >
                <AssetIcon asset={asset} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold whitespace-nowrap">{sentenceCase(asset.name)}</span>
                  <AssetStatus asset={asset} unsaved={hasUnsavedText(asset)} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function AssetIcon({ asset }: { asset: AssetView }) {
  if (asset.kind === "ad") return <ChannelIcon channel={asset.channel} />;
  const Icon = asset.kind === "landing_page" ? AppWindow : TextCursorInput;
  return <Icon aria-hidden className="size-5 shrink-0" />;
}

function AssetStatus({ asset, unsaved }: { asset: AssetView; unsaved: boolean }) {
  const look = "flex items-center gap-1 text-sm whitespace-nowrap";
  if (unsaved) return <span className={`${look} text-warn`}>Unsaved changes</span>;
  if (asset.issues.length > 0) {
    return (
      <span className={`${look} text-danger`}>
        <CircleAlert aria-hidden className="size-3.5" />
        {formatCount(asset.issues.length, "problem")}
      </span>
    );
  }
  if (asset.status === "approved") {
    return (
      <span className={`${look} text-approve-dark`}>
        <CircleCheck aria-hidden className="size-3.5" />
        Approved
      </span>
    );
  }
  return (
    <span className={`${look} text-muted`}>
      <CircleDashed aria-hidden className="size-3.5" />
      To review
    </span>
  );
}
