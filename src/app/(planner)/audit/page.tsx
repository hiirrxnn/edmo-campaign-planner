import { X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, type Tone } from "@/components/ui/badge";
import { buttonStyle } from "@/components/ui/button";
import { AUDIT_ACTIONS, AUDIT_GROUPS, type AuditEvent, type AuditGroup } from "@/domain/audit";
import { formatTimestamp } from "@/domain/dates";
import { ROLE_LABELS } from "@/domain/roles";
import { listAuditEvents } from "@/server/audit";
import { requirePlannerPage } from "@/server/page-access";

export const metadata: Metadata = { title: "Audit log" };

const TONES: Record<AuditGroup, Tone> = { approvals: "approve", edits: "neutral", launches: "plum", refusals: "danger" };

const isGroup = (value: unknown): value is AuditGroup => typeof value === "string" && value in AUDIT_GROUPS;

export default async function AuditPage({ searchParams }: PageProps<"/audit">) {
  const user = await requirePlannerPage();
  const query = await searchParams;
  const planId = typeof query.planId === "string" ? query.planId : undefined;
  const group = isGroup(query.group) ? query.group : undefined;
  const events = await listAuditEvents(user, { planId, group });

  const linkTo = (filter: { planId?: string; group?: string }) => {
    const search = new URLSearchParams(Object.entries(filter).filter((entry): entry is [string, string] => !!entry[1]));
    return search.size > 0 ? `/audit?${search}` : "/audit";
  };

  return (
    <>
      <h1 className="text-2xl">Audit log</h1>
      <p className="mt-2 text-muted">
        Every approval, edit and launch, with who did it and when. Blocked attempts are here too. Entries can’t be changed or
        deleted.
      </p>

      <nav aria-label="Filter" className="mt-6 mb-4 flex flex-wrap items-center gap-2">
        {[undefined, ...(Object.keys(AUDIT_GROUPS) as AuditGroup[])].map((option) => (
          <Link
            key={option ?? "all"}
            href={linkTo({ planId, group: option })}
            aria-current={option === group}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${option === group ? "bg-plum text-white" : "bg-surface text-muted ring-1 ring-line hover:text-plum hover:ring-plum"}`}
          >
            {option ? AUDIT_GROUPS[option] : "All"}
          </Link>
        ))}
        {planId && (
          <Link href={linkTo({ group })} className={buttonStyle({ variant: "quiet", size: "sm" })}>
            <X aria-hidden className="size-4" />
            Show every plan
          </Link>
        )}
      </nav>

      {events.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-field px-6 py-12 text-center text-muted">
          Nothing here yet. Actions show up as soon as someone takes them.
        </p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <table className="w-full text-left">
            <thead className="border-b border-line bg-canvas text-sm text-muted @max-4xl:hidden">
              <tr>
                <th className="px-5 py-2.5 font-medium">When</th>
                <th className="px-3 py-2.5 font-medium">Who</th>
                <th className="px-3 py-2.5 font-medium">Action</th>
                <th className="px-5 py-2.5 font-medium">What happened</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {events.map((event) => (
                <EventRow key={event.id} event={event} showPlan={!planId} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** Four columns where they fit. On narrow screens the first three move above the summary. */
function EventRow({ event, showPlan }: { event: AuditEvent; showPlan: boolean }) {
  const { label, group } = AUDIT_ACTIONS[event.action];
  const badge = <Badge tone={TONES[group]}>{label}</Badge>;
  const time = <time dateTime={event.at}>{formatTimestamp(event.at)}</time>;
  return (
    <tr className="align-top">
      <td className="px-5 py-3 text-sm whitespace-nowrap text-muted tabular-nums @max-4xl:hidden">{time}</td>
      <td className="px-3 py-3 whitespace-nowrap @max-4xl:hidden">
        <span className="block font-semibold">{event.userName}</span>
        <span className="block text-sm text-muted">{ROLE_LABELS[event.userRole]}</span>
      </td>
      <td className="px-3 py-3 @max-4xl:hidden">{badge}</td>
      <td className="px-5 py-3">
        <span className="mb-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted @4xl:hidden">
          {badge}
          <span>
            {event.userName}, {time}
          </span>
        </span>
        {event.summary}
        {showPlan && event.planId && (
          <Link href={`/plans/${event.planId}`} className="mt-0.5 block text-sm text-plum hover:underline">
            {event.planTitle}
          </Link>
        )}
      </td>
    </tr>
  );
}
