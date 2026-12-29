import { landingPageUrl } from "@/domain/links";
import { UNIVERSITY } from "@/domain/university";
import type { CopyPreviewProps } from "./asset-preview";
import { UniversityAvatar } from "./university-mark";

export function EmailPreview({ content, brief }: CopyPreviewProps) {
  // Filled in per recipient when the email is sent. "Jordan" is a sample.
  const body = (content.body ?? "")
    .replaceAll("{{first_name}}", "Jordan")
    .replaceAll("{{registration_link}}", landingPageUrl(brief));
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-white">
      <div className="flex gap-3 border-b border-line p-4">
        <UniversityAvatar className="size-9" />
        <div className="min-w-0 text-sm leading-snug">
          <p className="font-semibold">{UNIVERSITY.name}</p>
          <p className="mt-0.5 font-semibold wrap-anywhere">{content.subject}</p>
          <p className="truncate text-muted">{content.preheader}</p>
        </div>
      </div>
      <p className="p-4 text-sm leading-relaxed wrap-anywhere whitespace-pre-line">{body}</p>
      <div className="border-t border-line bg-canvas p-4 text-xs leading-relaxed text-muted">
        <p>
          {UNIVERSITY.name}, {UNIVERSITY.postalAddress}
        </p>
        <p>
          You asked us for information. <span className="underline">Unsubscribe</span>
        </p>
        <p className="mt-2 font-medium text-ink">This footer is added to every email. US law requires both lines.</p>
      </div>
    </div>
  );
}
