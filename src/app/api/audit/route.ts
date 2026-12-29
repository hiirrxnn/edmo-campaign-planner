import { z } from "zod";
import { AUDIT_GROUPS, type AuditGroup } from "@/domain/audit";
import { listAuditEvents } from "@/server/audit";
import { plannerRoute } from "@/server/http";

const filterSchema = z.object({
  planId: z.string().optional(),
  group: z.enum(Object.keys(AUDIT_GROUPS) as AuditGroup[]).optional(),
});

export const GET = plannerRoute(({ user, request }) => {
  const filter = filterSchema.parse(Object.fromEntries(new URL(request.url).searchParams));
  return listAuditEvents(user, filter);
});
