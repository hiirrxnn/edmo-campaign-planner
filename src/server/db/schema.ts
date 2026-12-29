import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, serial, text, timestamp, unique } from "drizzle-orm/pg-core";
import type { AssetContent, AssetKind } from "@/domain/assets";
import type { AuditAction } from "@/domain/audit";
import type { ChannelId } from "@/domain/channels";
import type { PlanStatus } from "@/domain/plan";
import type { Role } from "@/domain/roles";
import type { AudienceId, EventTypeId, ProgramId } from "@/domain/university";

const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const instant = () => timestamp({ withTimezone: true });

export const users = pgTable("users", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  title: text().notNull(),
  role: text().$type<Role>().notNull(),
});

/** One event brief and where it is in the flow. */
export const plans = pgTable(
  "plans",
  {
    id: id(),
    status: text().$type<PlanStatus>().notNull().default("planning"),
    /** Goes up on every change to the plan, its options or its assets. */
    revision: integer().notNull().default(1),

    eventType: text().$type<EventTypeId>().notNull(),
    programId: text().$type<ProgramId>().notNull(),
    title: text().notNull(),
    /** Campus wall-clock date and time, for example "2027-01-14" and "18:00". */
    date: text().notNull(),
    time: text().notNull(),
    audience: text().$type<AudienceId>().notNull(),
    registrationGoal: integer().notNull(),
    paidBudget: integer().notNull(),

    createdBy: text()
      .notNull()
      .references(() => users.id),
    approvedBy: text().references(() => users.id),
    approvedAt: instant(),
    launchedBy: text().references(() => users.id),
    launchedAt: instant(),
    createdAt: instant().notNull().defaultNow(),
    updatedAt: instant().notNull().defaultNow(),
  },
  (table) => [check("plans_status", sql`${table.status} in ('planning', 'in_review', 'launched')`)],
);

/** The campaigns recommended for a plan. The selected ones become ads. */
export const campaignOptions = pgTable(
  "campaign_options",
  {
    id: id(),
    planId: text()
      .notNull()
      .references(() => plans.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    channel: text().$type<ChannelId>().notNull(),
    audience: text().notNull(),
    reason: text().notNull(),
    budget: integer().notNull(),
    /** Copied from the catalogue, so later catalogue changes don't rewrite old plans. */
    costPerRegistration: integer().notNull(),
    selected: boolean().notNull().default(true),
    campaignRef: text(),
  },
  (table) => [
    unique("one_option_per_channel").on(table.planId, table.channel),
    check("budget_not_negative", sql`${table.budget} >= 0`),
  ],
);

/** The drafts under review: one ad per selected channel, a landing page and a form. */
export const assets = pgTable(
  "assets",
  {
    id: id(),
    planId: text()
      .notNull()
      .references(() => plans.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    kind: text().$type<AssetKind>().notNull(),
    channel: text().$type<ChannelId>(),
    content: jsonb().$type<AssetContent>().notNull(),
    /** Goes up on every change, so an approval can name exactly what was read. */
    version: integer().notNull().default(1),
    /** How many times this asset has been regenerated. */
    variation: integer().notNull().default(0),
    writtenBy: text().$type<"template" | "llm" | "person">().notNull(),
    status: text().$type<"draft" | "approved">().notNull().default("draft"),
    approvedBy: text().references(() => users.id),
    approvedAt: instant(),
  },
  (table) => [
    index("assets_plan").on(table.planId),
    check("assets_status", sql`${table.status} in ('draft', 'approved')`),
    // An approved asset always says who approved it and when.
    check(
      "approval_is_signed",
      sql`(${table.status} = 'approved') = (${table.approvedBy} is not null and ${table.approvedAt} is not null)`,
    ),
  ],
);

/** Append-only. A trigger in the migrations rejects updates and deletes. */
export const auditEvents = pgTable(
  "audit_events",
  {
    id: serial().primaryKey(),
    at: instant().notNull().defaultNow(),
    userId: text()
      .notNull()
      .references(() => users.id),
    /** Copied, so the log still reads correctly if someone changes name or role. */
    userName: text().notNull(),
    userRole: text().$type<Role>().notNull(),
    action: text().$type<AuditAction>().notNull(),
    summary: text().notNull(),
    planId: text(),
    /** Before and after values, or the reasons something was blocked. */
    detail: jsonb().$type<Record<string, unknown>>(),
  },
  (table) => [index("audit_plan").on(table.planId)],
);
