import type { ReactNode } from "react";
import type { Brief } from "@/domain/brief";
import { UNIVERSITY } from "@/domain/university";
import type { CopyPreviewProps } from "./asset-preview";
import { EventArt } from "./event-art";
import { UniversityAvatar } from "./university-mark";

interface SocialPostProps {
  brief: Brief;
  /** The line under the name: "Promoted", "Sponsored" or a time. */
  note: string;
  text: string | undefined;
  footer?: ReactNode;
}

function SocialPost({ brief, note, text, footer }: SocialPostProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-white">
      <div className="flex items-center gap-3 p-4 pb-3">
        <UniversityAvatar />
        <div className="leading-snug">
          <p className="font-semibold">{UNIVERSITY.name}</p>
          <p className="text-sm text-muted">{note}</p>
        </div>
      </div>
      <p className="px-4 pb-4 text-sm leading-relaxed wrap-anywhere whitespace-pre-line">{text}</p>
      <EventArt brief={brief} />
      {footer}
    </div>
  );
}

const ActionLabel = ({ children }: { children: string }) => (
  <span className="shrink-0 rounded-md bg-white px-3 py-1.5 text-sm font-semibold ring-1 ring-field">{children}</span>
);

export function LinkedInPreview({ content, brief }: CopyPreviewProps) {
  return (
    <SocialPost
      brief={brief}
      note="Promoted"
      text={content.introText}
      footer={
        <div className="flex items-center justify-between gap-4 bg-[#eef3f8] px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold wrap-anywhere">{content.headline}</p>
            <p className="text-xs text-muted">{UNIVERSITY.site}</p>
          </div>
          <ActionLabel>Register</ActionLabel>
        </div>
      }
    />
  );
}

export function MetaPreview({ content, brief }: CopyPreviewProps) {
  return (
    <SocialPost
      brief={brief}
      note="Sponsored"
      text={content.primaryText}
      footer={
        <div className="flex items-center justify-between gap-4 bg-[#f0f2f5] px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs text-muted uppercase">{UNIVERSITY.site}</p>
            <p className="font-semibold wrap-anywhere">{content.headline}</p>
          </div>
          <ActionLabel>Sign up</ActionLabel>
        </div>
      }
    />
  );
}

export function OrganicPreview({ content, brief }: CopyPreviewProps) {
  return <SocialPost brief={brief} note="Just now" text={content.post} />;
}
