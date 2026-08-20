import type { PrismaClient } from "@prisma/client";

export type Period = Readonly<{ from: Date; to: Date }>;

function validPeriod({ from, to }: Period) {
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from >= to) throw new Error("Invalid report period");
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
