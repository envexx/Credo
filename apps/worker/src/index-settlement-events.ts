import { applySettlementEvent, type FinalizedSettlementEvent } from "@proofpay/database";
import type { PrismaClient } from "@prisma/client";

export type InvoiceSettlementEvent = Omit<FinalizedSettlementEvent, "obligationKind" | "obligationId"> & {
  onchainObligationId: string;
};

export async function indexSettlementEvents(db: PrismaClient, events: readonly InvoiceSettlementEvent[]) {
  const settlements = [];
  for (const event of events) {
    const invoice = await db.invoice.findUnique({ where: { onchainId: event.onchainObligationId.toLowerCase() } });
    if (!invoice) throw new Error("Unknown invoice settlement event");
    const settlement = await applySettlementEvent(db, { ...event, obligationKind: "INVOICE", obligationId: invoice.id });
    await db.verificationJob.updateMany({
      where: { invoiceId: invoice.id, sourceChainKey: event.sourceChainKey, sourceTxHash: event.sourceTxHash.toLowerCase() },
      data: { status: "CONFIRMED", creditcoinTxHash: event.creditcoinTxHash.toLowerCase(), leasedBy: null, leaseExpiresAt: null },
    });
    settlements.push(settlement);
  }
  return settlements;
}
