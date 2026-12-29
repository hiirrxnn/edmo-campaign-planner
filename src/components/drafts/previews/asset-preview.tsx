import type { ReactNode } from "react";
import type { AssetDraft, CopyContent } from "@/domain/assets";
import type { Brief } from "@/domain/brief";
import type { ChannelId } from "@/domain/channels";
import { EmailPreview } from "./email-preview";
import { FormPreview } from "./form-preview";
import { GoogleSearchPreview } from "./google-search-preview";
import { LandingPagePreview } from "./landing-page-preview";
import { RetargetingPreview } from "./retargeting-preview";
import { LinkedInPreview, MetaPreview, OrganicPreview } from "./social-previews";

export interface CopyPreviewProps {
  content: CopyContent;
  brief: Brief;
}

const AD_PREVIEWS: Record<ChannelId, (props: CopyPreviewProps) => ReactNode> = {
  google_search: GoogleSearchPreview,
  linkedin: LinkedInPreview,
  meta: MetaPreview,
  retargeting: RetargetingPreview,
  email: EmailPreview,
  organic: OrganicPreview,
};

/** Shows a draft roughly the way a student would see it. */
export function AssetPreview({ draft, brief }: { draft: AssetDraft; brief: Brief }) {
  if (draft.kind === "form") return <FormPreview content={draft.content} />;
  const Preview = draft.kind === "ad" ? AD_PREVIEWS[draft.channel] : LandingPagePreview;
  return <Preview content={draft.content} brief={brief} />;
}
