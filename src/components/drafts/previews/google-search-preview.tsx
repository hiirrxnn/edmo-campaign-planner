import { landingPageUrl } from "@/domain/links";
import { UNIVERSITY } from "@/domain/university";
import type { CopyPreviewProps } from "./asset-preview";
import { UniversityAvatar } from "./university-mark";

export function GoogleSearchPreview({ content, brief }: CopyPreviewProps) {
  const headlines = [content.headline1, content.headline2, content.headline3].filter(Boolean);
  return (
    <div className="rounded-xl border border-line bg-white p-4 font-[Arial,sans-serif]">
      <p className="text-sm font-bold">Sponsored</p>
      <div className="mt-2.5 flex items-center gap-3">
        <UniversityAvatar className="size-7" />
        <div className="min-w-0 text-sm leading-snug">
          <p>{UNIVERSITY.name}</p>
          <p className="truncate text-xs text-[#4d5156]">https://{landingPageUrl(brief)}</p>
        </div>
      </div>
      <p className="mt-2 text-xl leading-snug wrap-anywhere text-[#1a0dab]">{headlines.join(" | ")}</p>
      <p className="mt-1 text-sm leading-relaxed wrap-anywhere text-[#4d5156]">
        {content.description1} {content.description2}
      </p>
    </div>
  );
}
