import { BriefcaseBusiness, Mail, Megaphone, Repeat, Search, UsersRound, type LucideIcon } from "lucide-react";
import type { ChannelId } from "@/domain/channels";

const ICONS: Record<ChannelId, LucideIcon> = {
  google_search: Search,
  linkedin: BriefcaseBusiness,
  meta: UsersRound,
  retargeting: Repeat,
  email: Mail,
  organic: Megaphone,
};

export function ChannelIcon({ channel, className = "size-5" }: { channel: ChannelId; className?: string }) {
  const Icon = ICONS[channel];
  return <Icon aria-hidden className={`shrink-0 ${className}`} />;
}
