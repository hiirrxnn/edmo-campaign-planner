import { and, desc, eq, inArray } from "drizzle-orm";
import { AUDIT_ACTIONS, type AuditAction, type AuditEvent, type AuditGroup } from "@/domain/audit";
import type { User } from "@/domain/roles";
import { getDb, type Db } from "./db/client";
import { auditEvents, plans } from "./db/schema";
import type { PlannerUser } from "./session";

export interface AuditEntry {
  action: AuditAction;
  /** What happened, in a sentence a colleague would understand. */
  summary: string;
  detail?: Record<string, unknown>;
}

export async function recordAudit(db: Db, user: User, planId: string | null, entries: AuditEntry[]): Promise<void> {
  if (entries.length === 0) return;
  await db
    .insert(auditEvents)
    .values(entries.map((entry) => ({ ...entry, planId, userId: user.id, userName: user.name, userRole: user.role })));
}

const PAGE_SIZE = 200;

export interface AuditFilter {
  planId?: string;
  group?: AuditGroup;
}

const actionsIn = (group: AuditGroup) =>
  (Object.keys(AUDIT_ACTIONS) as AuditAction[]).filter((action) => AUDIT_ACTIONS[action].group === group);

/** The newest entries first. Without a filter, everything. */
export async function listAuditEvents(_user: PlannerUser, { planId, group }: AuditFilter = {}): Promise<AuditEvent[]> {
  const db = await getDb();
  const rows = await db
    .select({ event: auditEvents, planTitle: plans.title })
    .from(auditEvents)
    .leftJoin(plans, eq(plans.id, auditEvents.planId))
    .where(
      and(
        planId ? eq(auditEvents.planId, planId) : undefined,
        group ? inArray(auditEvents.action, actionsIn(group)) : undefined,
      ),
    )
    .orderBy(desc(auditEvents.id))
    .limit(PAGE_SIZE);
  return rows.map(({ event, planTitle }) => ({
    id: event.id,
    at: event.at.toISOString(),
    userName: event.userName,
    userRole: event.userRole,
    action: event.action,
    summary: event.summary,
    planId: event.planId,
    planTitle,
  }));
}
