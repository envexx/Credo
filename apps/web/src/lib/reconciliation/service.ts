import type { PrismaClient } from "@prisma/client";
import { requireCapability } from "../auth/authorize";

const include = { invoice: { select: { id: true, amountAtomic: true, token: true } }, payRun: { select: { id: true, totalAmountAtomic: true, token: true } }, settlement: { select: { sourceTxHash: true, creditcoinTxHash: true } } } as const;

export const listExceptions = (db: PrismaClient, organizationId: string) => db.reconciliationException.findMany({ where: { organizationId }, include, orderBy: [{ resolvedAt: "asc" }, { createdAt: "desc" }] });

export const getException = (db: PrismaClient, organizationId: string, id: string) => db.reconciliationException.findFirst({ where: { id, organizationId }, include });

export async function resolveException(db: PrismaClient, organizationId: string, id: string, actorMemberId: string, note: string, now = new Date()) {
  const resolutionNote = note.trim();
  if (!resolutionNote || resolutionNote.length > 500) throw new Error("Invalid resolution note");
  return db.$transaction(async (tx) => {
    const actor = requireCapability(await tx.member.findFirst({ where: { id: actorMemberId, organizationId } }), "MANAGE_ACCOUNTING");
    await tx.$queryRaw`SELECT id FROM "ReconciliationException" WHERE id = ${id} AND "organizationId" = ${organizationId} FOR UPDATE`;
    const exception = await tx.reconciliationException.findFirst({ where: { id, organizationId }, include });
    if (!exception) throw new Error("Reconciliation exception not found");
    if (exception.resolvedAt) return exception;
    const resolved = await tx.reconciliationException.update({ where: { id }, data: { resolvedAt: now, resolutionNote }, include });
    await tx.auditLog.create({ data: { organizationId, actorMemberId: actor.id, action: "RECONCILIATION_RESOLVED", previousValue: exception.code, nextValue: resolutionNote } });
    return resolved;
  });
}
