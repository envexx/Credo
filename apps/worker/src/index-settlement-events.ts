import { applySettlementEvent, type FinalizedSettlementEvent } from "@proofpay/database";
import type { PrismaClient } from "@prisma/client";

export type SettlementEvent = Omit<FinalizedSettlementEvent, "obligationKind" | "obligationId"> & {
  onchainObligationId: string;
};

export async function indexSettlementEvents(db: PrismaClient, events: readonly SettlementEvent[]) {
  const settlements = [];
  for (const event of events) {
    const onchainId = event.onchainObligationId.toLowerCase();
    const [invoice, payRun] = await Promise.all([db.invoice.findUnique({ where: { onchainId } }), db.payRun.findUnique({ where: { onchainId } })]);
    if ((!invoice && !payRun) || (invoice && payRun)) throw new Error("Unknown settlement event");
    const obligation = invoice ?? payRun!;
    const settlement = await applySettlementEvent(db, { ...event, obligationKind: invoice ? "INVOICE" : "PAY_RUN", obligationId: obligation.id });
    await db.verificationJob.updateMany({
      where: { ...(invoice ? { invoiceId: invoice.id } : { payRunId: payRun!.id }), sourceChainKey: event.sourceChainKey, sourceTxHash: event.sourceTxHash.toLowerCase() },
      data: { status: "CONFIRMED", creditcoinTxHash: event.creditcoinTxHash.toLowerCase(), leasedBy: null, leaseExpiresAt: null },
    });
    settlements.push(settlement);
  }
  return settlements;
}
