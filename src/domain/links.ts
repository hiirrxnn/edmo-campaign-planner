import type { Brief } from "./brief";
import { UNIVERSITY } from "./university";

/** Where the landing page would live: "connected.example.edu/events/inside-the-online-mba". */
export function landingPageUrl(brief: Pick<Brief, "title">): string {
  const slug = brief.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${UNIVERSITY.site}/events/${slug || "event"}`;
}
