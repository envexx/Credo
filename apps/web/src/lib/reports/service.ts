import type { PrismaClient } from "@prisma/client";
import { requireCapability } from "../auth/authorize";

export type Period = Readonly<{ from: Date; to: Date }>;

export function validPeriod({ from, to }: Period) {
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from >= to) throw new Error("Invalid report period");
}

export const listClosedPeriods = (db: PrismaClient, organizationId: string) => db.accountingPeriod.findMany({ where: { organizationId }, orderBy: { periodEnd: "desc" } });

export async function closeAccountingPeriod(db: PrismaClient, organizationId: string, actorMemberId: string, period: Period, now = new Date()) {
  validPeriod(period);
  if (period.to > now) throw new Error("Invalid accounting period");
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${organizationId}, 0))`;
    const actor = requireCapability(await tx.member.findFirst({ where: { id: actorMemberId, organizationId } }), "MANAGE_ACCOUNTING");
    const unresolved = await tx.reconciliationException.count({ where: { organizationId, resolvedAt: null, OR: [{ createdAt: { gte: period.from, lt: period.to } }, { settlement: { finalizedAt: { gte: period.from, lt: period.to } } }] } });
    if (unresolved) throw new Error("Unresolved reconciliation exceptions prevent closing");
    const closed = await tx.accountingPeriod.create({ data: { organizationId, periodStart: period.from, periodEnd: period.to, closedAt: now, closedByMemberId: actor.id } });
    await tx.auditLog.create({ data: { organizationId, actorMemberId: actor.id, action: "PERIOD_CLOSED", nextValue: `${period.from.toISOString()}/${period.to.toISOString()}` } });
    return closed;
  });
}

export async function listLedger(db: PrismaClient, organizationId: string, period: Period) {
  validPeriod(period);
  return db.journalEntry.findMany({
    where: { organizationId, postedAt: { gte: period.from, lt: period.to } },
    include: { settlement: { select: { obligationKind: true, obligationId: true, token: true, sourceTxHash: true, creditcoinTxHash: true } }, lines: { include: { account: { select: { code: true, name: true } } }, orderBy: [{ side: "asc" }, { id: "asc" }] } },
    orderBy: [{ postedAt: "asc" }, { id: "asc" }],
  });
}

export async function buildPeriodReport(db: PrismaClient, organizationId: string, period: Period) {
  const entries = await listLedger(db, organizationId, period);
  let receivablesSettledAtomic = 0n, payrollPaidAtomic = 0n;
  for (const entry of entries) for (const line of entry.lines) {
    if (line.account.code === "ACCOUNTS_RECEIVABLE" && line.side === "CREDIT") receivablesSettledAtomic += line.amountAtomic;
    if (line.account.code === "PAYROLL_EXPENSE" && line.side === "DEBIT") payrollPaidAtomic += line.amountAtomic;
  }
  return { period, totals: { receivablesSettledAtomic, payrollPaidAtomic }, entries };
}

const csvCell = (value: string) => /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

export function reportCsv(entries: Awaited<ReturnType<typeof listLedger>>) {
  const rows = entries.map((entry) => {
    const primary = entry.lines.find(line => entry.settlement.obligationKind === "INVOICE" ? line.account.code === "ACCOUNTS_RECEIVABLE" && line.side === "CREDIT" : line.account.code === "PAYROLL_EXPENSE" && line.side === "DEBIT");
    return [entry.postedAt.toISOString(), entry.settlement.obligationKind, entry.settlement.obligationId, entry.settlement.token, primary?.amountAtomic.toString() ?? "0", "POSTED"].map(csvCell).join(",");
  });
  return ["date,type,reference,token,amount,status", ...rows].join("\n") + "\n";
}
