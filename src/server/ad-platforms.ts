import { randomBytes } from "node:crypto";
import type { ChannelId } from "@/domain/channels";

/**
 * Stands in for the Google, Meta, LinkedIn and email APIs. Nothing leaves this
 * process: it only returns an ID shaped like the ones those platforms give back.
 */
export function launchCampaign(channel: ChannelId): string {
  return `SIM-${channel.replace("_", "-")}-${randomBytes(3).toString("hex")}`.toUpperCase();
}
