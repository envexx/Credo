import { notFound } from "next/navigation";
import { db } from "../../../lib/db";
import { findPublicReceipt } from "../../../lib/receipts/service";

export default async function ReceiptPage({ params }: { params: Promise<{ publicToken: string }> }) {
  const receipt = await findPublicReceipt(db, (await params).publicToken);
  if (!receipt) notFound();
  return <main className="receipt-page">
    <p className="eyebrow">PUBLIC PROOF</p>
    <h1>Payment settled</h1>
    <dl>
      <dt>Status</dt><dd>{receipt.status}</dd>
      <dt>Type</dt><dd>{receipt.obligationKind}</dd>
      <dt>Amount (atomic)</dt><dd>{receipt.amountAtomic}</dd>
      <dt>Token</dt><dd>{receipt.token}</dd>
      <dt>Source chain</dt><dd>{receipt.sourceChainKey}</dd>
      <dt>Source transaction</dt><dd>{receipt.sourceTxHash}</dd>
      <dt>Creditcoin transaction</dt><dd>{receipt.creditcoinTxHash}</dd>
      <dt>Finalized</dt><dd>{receipt.finalizedAt.toISOString()}</dd>
    </dl>
  </main>;
}
