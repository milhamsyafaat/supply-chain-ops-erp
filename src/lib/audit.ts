import "server-only";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";

type AuditInput = {
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
};

// Append-only audit trail. Records are never updated or deleted (7-year retention).
export async function logAudit(actor: SessionUser | null, input: AuditInput) {
  await prisma.auditLog.create({
    data: {
      userId: actor?.id,
      actorEmail: actor?.email ?? "system",
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      details: input.details ? JSON.parse(JSON.stringify(input.details)) : undefined,
    },
  });
}
