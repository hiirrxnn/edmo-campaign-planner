import type { Role } from "./roles";

export const AUDIT_GROUPS = {
  approvals: "Approvals",
  edits: "Edits",
  launches: "Launches",
  refusals: "Blocked",
} as const;

export type AuditGroup = keyof typeof AUDIT_GROUPS;

export const AUDIT_ACTIONS = {
  "brief.created": { label: "Created brief", group: "edits" },
  "brief.edited": { label: "Edited brief", group: "edits" },
  "campaign.edited": { label: "Edited campaign", group: "edits" },
  "plan.approved": { label: "Approved plan", group: "approvals" },
  "plan.approval_blocked": { label: "Plan approval blocked", group: "refusals" },
  "plan.reopened": { label: "Reopened plan", group: "edits" },
  "asset.edited": { label: "Edited draft", group: "edits" },
  "asset.regenerated": { label: "Regenerated draft", group: "edits" },
  "asset.approved": { label: "Approved draft", group: "approvals" },
  "asset.approval_blocked": { label: "Draft approval blocked", group: "refusals" },
  "campaign.launched": { label: "Launched campaign", group: "launches" },
  "plan.launched": { label: "Launched plan", group: "launches" },
  "plan.launch_blocked": { label: "Launch blocked", group: "refusals" },
  "access.denied": { label: "Access denied", group: "refusals" },
} as const satisfies Record<string, { label: string; group: AuditGroup }>;

export type AuditAction = keyof typeof AUDIT_ACTIONS;

/** One line of the log, as shown on the audit page. */
export interface AuditEvent {
  id: number;
  at: string;
  userName: string;
  userRole: Role;
  action: AuditAction;
  /** What happened, in a sentence: "Changed the LinkedIn budget from $1,360 to $1,000". */
  summary: string;
  planId: string | null;
  planTitle: string | null;
}
