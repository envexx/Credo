import { PrismaClient } from "@prisma/client";
import { afterAll, beforeEach, expect, it } from "vitest";
import { buildPeriodReport, closeAccountingPeriod, listLedger, reportCsv } from "./service";
const db = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public" });
afterAll(() => db.$disconnect());
beforeEach(async () => { const [d] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`; if (d?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database"); await db.$executeRawUnsafe('TRUNCATE TABLE "Organization" CASCADE'); });
async function post(name: string, kind: "INVOICE" | "PAY_RUN", amount: bigint) {
  return db.$transaction(async tx => {
    const organization = await tx.organization.create({ data: { name, receiverAddress: `0x${"1".repeat(40)}` } });
    const obligationId = kind === "INVOICE" ? `invoice,\"${name}` : `payrun-${name}`;
    const common = { organizationId: organization.id, token: `0x${"2".repeat(40)}`, expiresAt: new Date("2030-01-01") };
    if (kind === "INVOICE") await tx.invoice.create({ data: { ...common, id: obligationId, receiver: organization.receiverAddress, amountAtomic: amount, status: "SETTLED" } });
    else await tx.payRun.create({ data: { ...common, id: obligationId, totalAmountAtomic: amount, status: "SETTLED" } });
    const settlement = await tx.settlement.create({ data: { organizationId: organization.id, obligationKind: kind, obligationId, invoiceId: kind === "INVOICE" ? obligationId : null, payRunId: kind === "PAY_RUN" ? obligationId : null, replayKey: `replay-${name}`, sourceChainKey: 1n, sourceBlockHeight: 1n, sourceTransactionIndex: BigInt(name.charCodeAt(0)), sourceTxHash: `source-${name}`, sourceLogIndex: 0, creditcoinTxHash: `credit-${name}`, creditcoinLogIndex: 0, token: common.token, sender: organization.receiverAddress, receiver: organization.receiverAddress, amountAtomic: amount, finalizedAt: new Date("2026-08-20T12:00:00Z") } });
    const primaryCode = kind === "INVOICE" ? "ACCOUNTS_RECEIVABLE" : "PAYROLL_EXPENSE";
    const primary = await tx.ledgerAccount.create({ data: { organizationId: organization.id, code: primaryCode, name: primaryCode, type: kind === "INVOICE" ? "ASSET" : "EXPENSE" } });
    const offset = await tx.ledgerAccount.create({ data: { organizationId: organization.id, code: "OFFSET", name: "Offset", type: "ASSET" } });
    await tx.journalEntry.create({ data: { organizationId: organization.id, settlementId: settlement.id, description: name, postedAt: settlement.finalizedAt, lines: { create: [
      { accountId: primary.id, side: kind === "INVOICE" ? "CREDIT" : "DEBIT", amountAtomic: amount },
      { accountId: offset.id, side: kind === "INVOICE" ? "DEBIT" : "CREDIT", amountAtomic: amount },
    ] } } });
    return organization;
  });
}
it("uses only tenant journal lines and exports stable escaped CSV", async () => { const invoiceOrg = await post("a", "INVOICE", 500n); await post("b", "PAY_RUN", 300n); const period = { from: new Date("2026-08-20"), to: new Date("2026-08-21") }, report = await buildPeriodReport(db, invoiceOrg.id, period); expect(report.totals).toEqual({ receivablesSettledAtomic: 500n, payrollPaidAtomic: 0n }); const csv = reportCsv(await listLedger(db, invoiceOrg.id, period)); expect(csv).toBe('date,type,reference,token,amount,status\n2026-08-20T12:00:00.000Z,INVOICE,"invoice,""a",0x2222222222222222222222222222222222222222,500,POSTED\n'); expect(reportCsv(await listLedger(db, invoiceOrg.id, period))).toBe(csv); });

it("blocks unresolved periods and makes a closed ledger immutable", async () => {
  const organization = await post("close", "INVOICE", 500n);
  const accountant = await db.member.create({ data: { organizationId: organization.id, walletAddress: `0x${"3".repeat(40)}`, walletAddressKey: `0x${"3".repeat(40)}`, role: "ACCOUNTANT" } });
  const invoice = await db.invoice.findFirstOrThrow({ where: { organizationId: organization.id } });
  const exception = await db.reconciliationException.create({ data: { organizationId: organization.id, invoiceId: invoice.id, code: "OVERPAID", differenceAtomic: 1n, createdAt: new Date("2026-08-20T13:00:00Z") } });
  const period = { from: new Date("2026-08-20"), to: new Date("2026-08-21") };

  await expect(closeAccountingPeriod(db, organization.id, accountant.id, period, new Date("2026-08-22"))).rejects.toThrow("prevent closing");
  await db.reconciliationException.update({ where: { id: exception.id }, data: { resolvedAt: new Date("2026-08-21") } });
  const closed = await closeAccountingPeriod(db, organization.id, accountant.id, period, new Date("2026-08-22"));
  expect(closed).toMatchObject({ closedByMemberId: accountant.id, periodStart: period.from, periodEnd: period.to });
  const line = await db.journalLine.findFirstOrThrow({ where: { organizationId: organization.id } });
  await expect(db.journalLine.update({ where: { id: line.id }, data: { amountAtomic: line.amountAtomic } })).rejects.toThrow("Accounting period is closed");
  await expect(closeAccountingPeriod(db, organization.id, accountant.id, { from: new Date("2026-08-20T12:00:00Z"), to: new Date("2026-08-22") }, new Date("2026-08-23"))).rejects.toThrow("overlaps");
  expect(await db.auditLog.count({ where: { action: "PERIOD_CLOSED" } })).toBe(1);
});
